import test from 'node:test';
import assert from 'node:assert/strict';
import { SHARED_TEXT, privacyPolicy } from '../src/index.js';

test('the privacy policy is complete in every language, and is a draft until the details are filled in', () => {
  const full = { owner: 'Test Owner', contact: 'test@example.com', updated: '2027-02-01', backupDays: '30' };
  const shape = (p) => p.sections.map((s) => s.points.length);
  for (const language of ['en', 'mr', 'hi']) {
    const draft = privacyPolicy(language, {});
    assert.ok(draft.draft && JSON.stringify(draft).includes('['));
    const done = privacyPolicy(language, full);
    assert.equal(done.draft, null);
    const words = [done.title, done.intro, ...done.sections.flatMap((s) => [s.title, ...s.points])];
    assert.ok(words.every((w) => w && !/[[\]{}]/.test(w)));
    for (const value of ['Test Owner', 'test@example.com', '01/02/2027', '30']) assert.ok(words.some((w) => w.includes(value)), value);
    assert.deepEqual(shape(done), shape(privacyPolicy('en', full)));
  }
  for (const [key, row] of Object.entries(SHARED_TEXT)) assert.ok(row.length === 3 && row.every(Boolean), key);
});
