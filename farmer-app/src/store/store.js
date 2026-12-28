import { AppState } from 'react-native';
import { create } from 'zustand';
import * as Crypto from 'expo-crypto';
import * as Network from 'expo-network';
import {
  billFarmsSchema, check, correctionSchema, dashboard, farmSchema, helpSchema, lineAmount, MAX_PAISE, MAX_WAITING_HELP, paymentFarmsSchema, paymentSchema,
  purchaseSchema, shopSchema, shopSummaries, voidSchema, withBalances,
} from '@hishob/shared';
import * as local from './db';
import { request, RequestError } from './api';
import { dropToken, readToken, saveToken } from './token';
import { dropPhoto, keepPhoto, photoForm } from './files';

const EMPTY = { shops: [], farms: [], purchases: [], payments: [], history: [], help: [], outbox: [], problems: [], notices: [], hiddenNotices: [], lists: [], lastSync: null };

export const useStore = create(() => ({
  ready: false, language: 'mr', token: null, user: null, signedOut: false, accountDeleted: false,
  syncing: false, offline: false, newShopId: null, newFarmId: null, info: null, ...EMPTY,
}));
const { getState: get, setState: set } = useStore;

export async function start() {
  const [{ kv, ...data }, token] = await Promise.all([local.loadAll(), readToken()]);
  set({
    ...data, token, user: kv.user ?? null, language: kv.language ?? 'mr',
    problems: kv.problems ?? [], notices: kv.notices ?? [], hiddenNotices: kv.hiddenNotices ?? [], lists: kv.lists ?? [],
    info: kv.info ?? null, lastSync: kv.lastSync ?? null, ready: true,
  });
  // The first try often fails when internet is only just back, so try again a little later.
  let again = [];
  function refresh() {
    again.forEach(clearTimeout);
    again = [3000, 10000].map((ms) => setTimeout(() => get().offline && !get().signedOut && sync(), ms));
    return get().token ? sync() : loadInfo();
  }
  AppState.addEventListener('change', (state) => state === 'active' && refresh());
  Network.addNetworkStateListener(({ isConnected }) => isConnected && refresh());
  // Weak internet often fails without the phone noticing, so look again. Quickly while the farmer's records are not here at all.
  setInterval(() => get().token && !get().lastSync && !get().signedOut && sync(), 10000);
  setInterval(() => (get().outbox.length || get().offline) && !get().signedOut && sync(), 60000);
  refresh();
}

/** The support number and the policy details, for the screens before signing in. Afterwards they come with the records. */
async function loadInfo() {
  const answer = await request('GET', '/app-info').catch(() => null);
  if (answer) await saveInfo(answer.info);
}
async function saveInfo(info) {
  set({ info });
  await local.setKv('info', info);
}

// ---- Account

async function openSession({ token, user }) {
  // Another farmer's records must never show up on a shared phone.
  if (get().user && get().user.id !== user.id) {
    await local.wipe();
    set(EMPTY);
  }
  await saveToken(token);
  await local.setKv('user', user);
  await local.setKv('language', user.language);
  set({ token, user, language: user.language, signedOut: false, accountDeleted: false });
  sync(); // not awaited: the farmer can start working while records arrive
}
export const login = async (body) => openSession(await request('POST', '/auth/login', { body }));
export const register = async (body) => openSession(await request('POST', '/auth/register', { body }));
export const changePassword = async (body) =>
  openSession(await request('POST', '/auth/change-password', { token: get().token, body }));

/** Removes the account's records from this phone, with the photos that were still waiting to be sent. */
export async function logout(changes) {
  const waiting = get().outbox.map((op) => op.photoUri).filter(Boolean);
  await dropToken();
  await local.wipe();
  set({ ...EMPTY, token: null, user: null, signedOut: false, ...changes });
  for (const uri of waiting) await dropPhoto(uri).catch(() => {});
}

let noAnswer = false;
/** Deletes the account on the server and then on this phone. Needs internet. */
export async function deleteAccount(password) {
  try {
    await request('POST', '/auth/delete-account', { token: get().token, body: { password }, timeout: 60000 });
  } catch (error) {
    // The first try can succeed although its answer got lost. The account is then unknown at the second try.
    if (!(noAnswer && error.status === 401)) {
      noAnswer = error.status === 0;
      throw error;
    }
  }
  noAnswer = false;
  await logout({ accountDeleted: true });
}

export async function setLanguage(language) {
  set({ language });
  await local.setKv('language', language);
  if (get().user) await updateProfile({ language });
}
export async function updateProfile(changes) {
  const op = await local.saveChange({}, { method: 'PATCH', path: '/auth/me', body: changes, label: 'profile' });
  // Both at once, so the details that a sync brings in can never undo a change that is still to be sent.
  set((s) => ({ user: { ...s.user, ...changes }, outbox: [...s.outbox, op] }));
  await local.setKv('user', get().user);
  sync();
}

/** Lets support look at the records for a day, or stops it. Needs internet, because it must be true at once. */
export async function allowSupport(allow) {
  const { supportUntil } = await request('POST', '/support-access', { token: get().token, body: { allow } });
  set((s) => ({ user: { ...s.user, supportUntil } }));
  await local.setKv('user', get().user);
  Promise.resolve(running).then(sync); // support sees what is on the server, so send what still waits on this phone
}

// ---- Entries. Each is saved on the phone first and then sent.
// They return { errors } with the same keys the server would use, or { id }.

async function commit(changes, operation) {
  const op = await local.saveChange(changes, operation);
  set((s) => {
    const next = { outbox: [...s.outbox, op] };
    for (const [kind, rows] of Object.entries(changes)) {
      const ids = new Set(rows.map((r) => r.id));
      next[kind] = [...s[kind].filter((r) => !ids.has(r.id)), ...rows];
    }
    return next;
  });
  sync();
}
const now = () => new Date().toISOString();
const event = (fields) => ({ id: Crypto.randomUUID(), createdAt: now(), reason: null, before: null, after: null, ...fields });
const findBill = (id) => withBalances(get().purchases, get().payments).find((b) => b.id === id);

export async function saveShop(input, id) {
  const { data, errors } = check(shopSchema, { ...input, id: id ?? Crypto.randomUUID() });
  if (errors) return { errors };
  const old = get().shops.find((s) => s.id === id);
  const row = { archivedAt: null, createdAt: now(), ...old, ...data };
  await commit(
    { shops: [row] },
    old
      ? { method: 'PUT', path: `/shops/${id}`, body: data, label: 'shop', name: data.name }
      : { method: 'POST', path: '/shops', body: data, label: 'shop', name: data.name },
  );
  return { id: row.id };
}
export async function setShopHidden(shop, hidden) {
  const row = { ...get().shops.find((s) => s.id === shop.id), archivedAt: hidden ? now() : null };
  await commit({ shops: [row] }, { method: 'POST', path: `/shops/${shop.id}/${hidden ? 'archive' : 'restore'}`, label: 'shop', name: shop.name });
}

export async function saveFarm(input, id) {
  const { data, errors } = check(farmSchema, { ...input, id: id ?? Crypto.randomUUID() });
  if (errors) return { errors };
  const old = get().farms.find((f) => f.id === id);
  await commit(
    { farms: [{ archivedAt: null, createdAt: now(), ...old, ...data }] },
    { method: old ? 'PUT' : 'POST', path: old ? `/farms/${id}` : '/farms', body: data, label: 'farm', name: data.name },
  );
  return { id: data.id };
}
export async function setFarmHidden(farm, hidden) {
  const row = { ...get().farms.find((f) => f.id === farm.id), archivedAt: hidden ? now() : null };
  await commit({ farms: [row] }, { method: 'POST', path: `/farms/${farm.id}/${hidden ? 'archive' : 'restore'}`, label: 'farm', name: farm.name });
}

/** choices: [{ shares, isShared }], one per product. Amounts do not change. */
export async function setBillFarms(id, choices) {
  const { data, errors } = check(billFarmsSchema, { operationId: Crypto.randomUUID(), items: choices });
  if (errors) return { errors };
  const bill = get().purchases.find((p) => p.id === id);
  const row = { ...bill, items: bill.items.map((item, i) => ({ ...item, ...data.items[i] })) };
  const entry = { ...event({ entity: 'PURCHASE', entityId: id, purchaseId: id, action: 'FARMS_CHANGED' }), id: data.operationId };
  await commit(
    { purchases: [row], history: [entry] },
    { method: 'PUT', path: `/purchases/${id}/farms`, body: data, label: 'bill', name: shopName(bill.shopId), amountPaise: bill.totalPaise },
  );
  return { id };
}

function priced(items) {
  const rows = items.map((i) => ({ ...i, amountPaise: lineAmount(i.quantity, i.pricePaise) }));
  const totalPaise = rows.reduce((t, r) => t + r.amountPaise, 0);
  return { rows, totalPaise, error: totalPaise <= 0 ? 'badAmount' : totalPaise > MAX_PAISE ? 'amountTooBig' : null };
}
const shopName = (id) => get().shops.find((s) => s.id === id)?.name ?? '';

export async function addBill(input) {
  const draft = { ...input, id: Crypto.randomUUID(), payment: input.payment && { ...input.payment, id: Crypto.randomUUID() } };
  const { data, errors } = check(purchaseSchema, draft);
  if (errors) return { errors };
  const { payment, items, ...bill } = data;
  const { rows, totalPaise, error } = priced(items);
  if (error) return { errors: { items: error } };
  if (payment && payment.amountPaise > totalPaise) return { errors: { 'payment.amountPaise': 'moreThanDue' } };
  const row = { ...bill, items: rows, totalPaise, originalTotalPaise: totalPaise, hasPhoto: false, voidedAt: null, createdAt: now() };
  const history = [event({ entity: 'PURCHASE', entityId: row.id, purchaseId: row.id, action: 'CREATED', after: { totalPaise } })];
  const payments = [];
  if (payment) {
    payments.push({ ...payment, purchaseId: row.id, voidedAt: null, createdAt: now() });
    history.push(event({ entity: 'PAYMENT', entityId: payment.id, purchaseId: row.id, action: 'CREATED', after: payment }));
  }
  await commit(
    { purchases: [row], payments, history },
    { method: 'POST', path: '/purchases', body: data, label: 'bill', name: shopName(row.shopId), amountPaise: totalPaise },
  );
  return { id: row.id };
}

export async function correctBill(id, input) {
  const { data, errors } = check(correctionSchema, { ...input, operationId: Crypto.randomUUID() });
  if (errors) return { errors };
  const { operationId, reason, items, ...bill } = data;
  const { rows, totalPaise, error } = priced(items);
  const old = findBill(id);
  if (error) return { errors: { items: error } };
  if (totalPaise < old.paidPaise) return { errors: { items: 'belowPaid' } };
  if (old.payments.some((p) => p.paidOn < bill.purchaseDate)) return { errors: { purchaseDate: 'afterPayment' } };
  const before = get().purchases.find((p) => p.id === id);
  const after = { ...before, ...bill, items: rows, totalPaise };
  const entry = { ...event({ entity: 'PURCHASE', entityId: id, purchaseId: id, action: 'CORRECTED', reason, before, after }), id: operationId };
  await commit(
    { purchases: [after], history: [entry] },
    { method: 'PUT', path: `/purchases/${id}`, body: data, label: 'bill', name: shopName(bill.shopId), amountPaise: totalPaise },
  );
  return { id };
}

export async function addPayment(input) {
  const { data, errors } = check(paymentSchema, { ...input, id: Crypto.randomUUID() });
  if (errors) return { errors };
  const bill = findBill(data.purchaseId);
  if (!bill) return { errors: { amountPaise: 'billCancelled' } };
  if (data.amountPaise > bill.remainingPaise) return { errors: { amountPaise: 'moreThanDue' } };
  if (data.paidOn < bill.purchaseDate) return { errors: { paidOn: 'beforeBill' } };
  await commit(
    {
      payments: [{ ...data, voidedAt: null, createdAt: now() }],
      history: [event({ entity: 'PAYMENT', entityId: data.id, purchaseId: bill.id, action: 'CREATED', after: data })],
    },
    { method: 'POST', path: '/payments', body: data, label: 'payment', name: shopName(bill.shopId), amountPaise: data.amountPaise },
  );
  return { id: data.id };
}

/** Says which farms' part of the bill a payment was for. The amount does not change. */
export async function setPaymentFarms(id, forFarms) {
  const { data, errors } = check(paymentFarmsSchema, { operationId: Crypto.randomUUID(), forFarms });
  if (errors) return { errors };
  const row = get().payments.find((p) => p.id === id);
  const after = { amountPaise: row.amountPaise };
  await commit(
    { payments: [{ ...row, forFarms: data.forFarms }], history: [{ ...event({ entity: 'PAYMENT', entityId: id, purchaseId: row.purchaseId, action: 'FARMS_CHANGED', after }), id: data.operationId }] },
    { method: 'PUT', path: `/payments/${id}/farms`, body: data, label: 'payment', name: shopName(get().purchases.find((p) => p.id === row.purchaseId).shopId), amountPaise: row.amountPaise },
  );
  return { id };
}

/** kind is 'purchases' or 'payments'. The entry stays visible in the history. */
export async function cancelEntry(kind, id, reason) {
  const { data, errors } = check(voidSchema, { reason, operationId: Crypto.randomUUID() });
  if (errors) return { errors };
  if (kind === 'purchases' && findBill(id)?.paidPaise > 0) return { errors: { reason: 'cancelPaymentsFirst' } };
  const row = get()[kind].find((r) => r.id === id);
  const purchaseId = kind === 'purchases' ? id : row.purchaseId;
  const before = kind === 'purchases' ? { totalPaise: row.totalPaise } : { amountPaise: row.amountPaise };
  const entry = event({ entity: kind === 'purchases' ? 'PURCHASE' : 'PAYMENT', entityId: id, purchaseId, action: 'CANCELLED', reason: data.reason, before });
  await commit(
    { [kind]: [{ ...row, voidedAt: now(), voidReason: data.reason }], history: [{ ...entry, id: data.operationId }] },
    { method: 'POST', path: `/${kind}/${id}/void`, body: data, label: kind === 'purchases' ? 'bill' : 'payment', name: '', amountPaise: row.totalPaise ?? row.amountPaise },
  );
  return { id };
}

/** A question to Hishob support. It waits on the phone until there is internet. */
export async function askHelp(input) {
  const { data, errors } = check(helpSchema, { ...input, id: Crypto.randomUUID() });
  if (errors) return { errors };
  if (get().help.filter((h) => !h.doneAt).length >= MAX_WAITING_HELP) return { errors: { form: 'HELP_FULL' } };
  await commit(
    { help: [{ ...data, answer: null, doneAt: null, createdAt: now() }] },
    { method: 'POST', path: '/help', body: data, label: 'help' },
  );
  return { id: data.id };
}

/** True for a PDF picked on this phone. Some phones give no type, only the name. */
export const isPdf = (asset) => asset.mimeType === 'application/pdf' || /\.pdf$/i.test(asset.name ?? '');
export async function addPhoto(billId, asset) {
  const uri = await keepPhoto(isPdf(asset) ? { ...asset, mimeType: 'application/pdf' } : asset, billId);
  const bill = get().purchases.find((p) => p.id === billId);
  await commit(
    { purchases: [{ ...bill, hasPhoto: true, isPdf: isPdf(asset), localPhoto: uri }] },
    { method: 'POST', path: `/purchases/${billId}/photo`, photoUri: uri, label: 'photo', name: shopName(bill.shopId) },
  );
}
export async function photoSource(bill) {
  if (bill.localPhoto) return { url: bill.localPhoto, isPdf: bill.isPdf, waiting: true };
  return request('GET', `/purchases/${bill.id}/photo`, { token: get().token });
}

// ---- Sending to the server

const shouldRetry = ({ status }) => status === 0 || status === 408 || status === 429 || status >= 500;
let running = null;

/** Sends waiting entries in the order they were made, then refreshes the phone's copy. */
export function sync() {
  if (!get().ready || !get().token || get().user?.mustChangePassword) return Promise.resolve();
  const started = get().token;
  running ??= runSync(started).finally(() => {
    running = null;
    set({ syncing: false });
    const { token, outbox, offline, signedOut } = get();
    // Someone else signed in meanwhile, or an entry was added in the last moments of this run.
    if (token !== started || (outbox.length && !offline && !signedOut)) sync();
  });
  return running;
}

/** Everything here belongs to the farmer who holds `token`. It stops when they sign out, so nothing of theirs is left on the phone. */
async function runSync(token) {
  set({ syncing: true });
  const left = () => get().token !== token;
  try {
    for (;;) {
      while (get().outbox.length) {
        if (left()) return; // what waits now can be another farmer's
        const op = get().outbox[0];
        try {
          const form = op.photoUri ? await photoForm(op.photoUri) : undefined;
          await request(op.method, op.path, { token, body: op.body, form, timeout: form ? 90000 : 20000 });
        } catch (error) {
          const refused = error instanceof RequestError && !shouldRetry(error) && error.status !== 401 && error.code !== 'PASSWORD_CHANGE_REQUIRED';
          if (!refused || left()) throw error;
          const problems = [...get().problems, { id: Crypto.randomUUID(), code: error.code, label: op.label, name: op.name, amountPaise: op.amountPaise }];
          await local.setKv('problems', problems);
          set({ problems });
        }
        await local.removeFromOutbox(op.seq);
        set((s) => ({ outbox: s.outbox.filter((o) => o.seq !== op.seq) }));
        if (op.photoUri) await dropPhoto(op.photoUri).catch(() => {});
      }
      const snapshot = await request('GET', '/snapshot', { token });
      if (left()) return;
      if (get().outbox.length) continue; // something was added meanwhile: send it first
      const { user, shops, farms, purchases, payments, history, help, notices, info, lists, takenAt } = snapshot;
      // Support may have corrected the farmer's details.
      const language = user.language === get().user.language ? get().language : user.language;
      set({ user, language, shops, farms, purchases, payments, history, help, notices, lists, info, lastSync: takenAt, offline: false });
      await local.replaceRecords(snapshot, { user, language, notices, lists, info, lastSync: takenAt });
      // An entry saved while the copy was being replaced must not be lost from the phone.
      if (get().outbox.length && !left()) continue;
      return;
    }
  } catch (error) {
    if (left()) return;
    if (error.status === 401) set({ signedOut: true });
    else if (error.code === 'PASSWORD_CHANGE_REQUIRED') set((s) => ({ user: { ...s.user, mustChangePassword: true } }));
    else set({ offline: true });
  }
}
/** Closes a message or an answer on this phone. Those that are over are forgotten. */
export async function hideNotice(id) {
  const { notices, help, hiddenNotices } = get();
  const hidden = [...hiddenNotices.filter((old) => [...notices, ...help].some((n) => n.id === old)), id];
  set({ hiddenNotices: hidden });
  await local.setKv('hiddenNotices', hidden);
}
export async function clearProblems() {
  set({ problems: [] });
  await local.setKv('problems', []);
}

// ---- Balances, worked out once per change

let cached = {};
export function useLedger() {
  const farms = useStore((s) => s.farms);
  const shops = useStore((s) => s.shops);
  const purchases = useStore((s) => s.purchases);
  const payments = useStore((s) => s.payments);
  if (cached.shops !== shops || cached.purchases !== purchases || cached.payments !== payments) {
    const newest = (a, b) => b.purchaseDate.localeCompare(a.purchaseDate) || b.createdAt.localeCompare(a.createdAt);
    cached = {
      shops, purchases, payments,
      bills: withBalances(purchases, payments).sort(newest),
      totals: dashboard(shops, purchases, payments),
      shopList: shopSummaries(shops, purchases, payments),
      shopName: (id) => shops.find((s) => s.id === id)?.name ?? '',
    };
  }
  return { ...cached, farms };
}
