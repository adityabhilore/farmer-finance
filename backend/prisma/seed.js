// Creates the admin account from backend/.env. Safe to run again: it updates the password.
import { db } from '../src/lib/db.js';
import { hashPassword } from '../src/routes/auth.js';
import { check, loginSchema } from '@hishob/shared';

const { data, errors } = check(loginSchema, { mobile: process.env.ADMIN_MOBILE, password: process.env.ADMIN_PASSWORD });
if (errors || data.password.length < 8) {
  console.error('Set ADMIN_MOBILE (10 digits) and ADMIN_PASSWORD (8 or more characters) in backend/.env.');
  process.exit(1);
}
const existing = await db.user.findUnique({ where: { mobile: data.mobile } });
if (existing && existing.role !== 'ADMIN') {
  console.error('ADMIN_MOBILE already belongs to a farmer. Use another number.');
  process.exit(1);
}
const passwordHash = await hashPassword(data.password);
await db.user.upsert({
  where: { mobile: data.mobile },
  create: { role: 'ADMIN', name: 'Admin', mobile: data.mobile, passwordHash, rights: ['TEAM'], village: '', taluka: '', district: '', state: '' },
  update: { passwordHash, rights: ['TEAM'], isActive: true, mustChangePassword: false, tokenVersion: { increment: 1 } },
});
console.log(`Admin account ready for ${data.mobile}. The password is ADMIN_PASSWORD in backend/.env.`);
await db.$disconnect();
