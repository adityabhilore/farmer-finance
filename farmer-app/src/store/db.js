// The phone's own copy of the farmer's records. The app always reads from here, so it works without internet.
import * as SQLite from 'expo-sqlite';

let opening;
const open = () =>
  (opening ??= (async () => {
    const db = await SQLite.openDatabaseAsync('hishob.db');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (kind, id));
      CREATE TABLE IF NOT EXISTS outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    `);
    return db;
  })());

// Writes run one after another, so two saves can never share a half-finished transaction.
let queue = Promise.resolve();
function write(work) {
  const run = queue.then(async () => {
    const db = await open();
    let result;
    await db.withTransactionAsync(async () => {
      result = await work(db);
    });
    return result;
  });
  queue = run.catch(() => {});
  return run;
}

const KINDS = ['shops', 'farms', 'purchases', 'payments', 'history', 'help'];
const put = (db, kind, row) =>
  db.runAsync('INSERT OR REPLACE INTO records (kind, id, json) VALUES (?, ?, ?)', [kind, row.id, JSON.stringify(row)]);

export async function loadAll() {
  const db = await open();
  const data = { shops: [], farms: [], purchases: [], payments: [], history: [], help: [] };
  for (const r of await db.getAllAsync('SELECT kind, json FROM records')) data[r.kind]?.push(JSON.parse(r.json));
  const outbox = (await db.getAllAsync('SELECT seq, json FROM outbox ORDER BY seq')).map((r) => ({ seq: r.seq, ...JSON.parse(r.json) }));
  const kv = Object.fromEntries((await db.getAllAsync('SELECT key, value FROM kv')).map((r) => [r.key, JSON.parse(r.value)]));
  return { ...data, outbox, kv };
}

/** Saves changed records and the request that must reach the server, together or not at all. */
export const saveChange = (changes, request) =>
  write(async (db) => {
    for (const [kind, rows] of Object.entries(changes)) for (const row of rows) await put(db, kind, row);
    const { lastInsertRowId } = await db.runAsync('INSERT INTO outbox (json) VALUES (?)', [JSON.stringify(request)]);
    return { seq: lastInsertRowId, ...request };
  });

export const removeFromOutbox = (seq) => write((db) => db.runAsync('DELETE FROM outbox WHERE seq = ?', [seq]));

const putKv = (db, key, value) => db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
export const setKv = (key, value) => write((db) => putKv(db, key, value));

/** Replaces the phone's copy and what belongs to it, together or not at all. */
export const replaceRecords = (snapshot, kv) =>
  write(async (db) => {
    await db.runAsync('DELETE FROM records');
    for (const kind of KINDS) for (const row of snapshot[kind] ?? []) await put(db, kind, row);
    for (const [key, value] of Object.entries(kv)) await putKv(db, key, value);
  });

export const wipe = () =>
  write(async (db) => {
    await db.runAsync('DELETE FROM records');
    await db.runAsync('DELETE FROM outbox');
    await db.runAsync("DELETE FROM kv WHERE key NOT IN ('language', 'info')");
  });
