import { randomInt } from 'node:crypto';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { hashPassword } from '../src/routes/auth.js';

export const rs = (n) => n * 100;
// Random, so test files can run side by side on one database.
export const newMobile = () => `9${randomInt(100_000_000, 1_000_000_000)}`;
export const details = () => ({
  name: 'Test Farmer', mobile: newMobile(), password: 'secret123',
  village: 'Ozar', taluka: 'Niphad', district: 'Nashik', state: 'Maharashtra',
});
export const item = (rupees, extra = {}) => ({
  productName: 'Urea', category: 'FERTILIZER', quantity: 1, unit: 'BAG', pricePaise: rs(rupees), ...extra,
});

/** Registers a farmer and returns helpers that call the API as that farmer. */
export async function farmer() {
  const info = details();
  const { body } = await request(app).post('/api/auth/register').send(info).expect(201);
  const as = (token) => (method, path, data) =>
    request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(data);
  const call = as(body.token);
  return {
    ...info, id: body.user.id, call, as,
    shop: async (name = 'Shop A') => (await call('post', '/shops', { name }).expect(201)).body.shop,
    farm: async (name = 'Grapes', extra = {}) => (await call('post', '/farms', { name, crop: 'grape', ...extra }).expect(201)).body.farm,
    bill: async (shopId, rupees, extra = {}) =>
      (await call('post', '/purchases', { shopId, purchaseDate: '2026-01-10', items: [item(rupees)], ...extra }).expect(201)).body.purchase,
    pay: (purchaseId, rupees, extra = {}) =>
      call('post', '/payments', { purchaseId, amountPaise: rs(rupees), method: 'CASH', paidOn: '2026-02-01', ...extra }),
  };
}

/** Makes an admin and returns a function that calls the admin API as them. */
export async function adminUser(rights = ['TEAM'], name = 'Asha') {
  const mobile = newMobile();
  const { id } = await db.user.create({
    data: { role: 'ADMIN', name, rights, mobile, passwordHash: await hashPassword('admin-pass'), village: '', taluka: '', district: '', state: '' },
  });
  const { token } = (await request(app).post('/api/admin/login').send({ mobile, password: 'admin-pass' }).expect(200)).body;
  const call = (method, path, data) => request(app)[method](`/api/admin${path}`).set('Authorization', `Bearer ${token}`).send(data);
  return Object.assign(call, { id, mobile, token });
}
