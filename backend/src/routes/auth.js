import { Router } from 'express';
import bcrypt from 'bcrypt'; // the native one: it works beside the main thread, so sign-ins do not hold up other farmers
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { changePasswordSchema, deleteAccountSchema, loginSchema, profileSchema, registerSchema } from '@hishob/shared';
import { db } from '../lib/db.js';
import { config } from '../config.js';
import { requireUser, signToken } from '../lib/auth.js';
import { ApiError, parse } from '../lib/errors.js';
import { removePhoto } from '../lib/photos.js';
import { userView } from '../lib/view.js';

const ROUNDS = config.isTest ? 4 : 11;
export const hashPassword = (password) => bcrypt.hash(password, ROUNDS);
// Compared against when the mobile number is unknown, so both cases take the same time.
const decoyHash = hashPassword('no-such-farmer');

const limiter = (limit, keyGenerator, options) =>
  rateLimit({
    windowMs: 15 * 60_000,
    limit,
    keyGenerator,
    skip: () => config.isTest,
    ...options,
    handler: (_req, _res, next) =>
      next(new ApiError(429, 'TOO_MANY_TRIES', 'Too many tries. Wait 15 minutes and try again.')),
  });
const byIp = (req) => ipKeyGenerator(req.ip);
const byMobile = (req) => `${byIp(req)}|${String(req.body?.mobile ?? '').replace(/\D/g, '').slice(-10)}`;

const session = (user) => ({ token: signToken(user), user: userView(user) });

export async function signIn(role, body) {
  const { mobile, password } = parse(loginSchema, body);
  const user = await db.user.findUnique({ where: { mobile } });
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await decoyHash));
  if (!user || !matches || user.role !== role) {
    throw new ApiError(401, 'WRONG_LOGIN', 'The mobile number or password is wrong.');
  }
  if (!user.isActive) throw new ApiError(403, 'ACCOUNT_PAUSED', 'This account is paused. Contact support.');
  return session(user);
}
// Many phones can share one internet address (village Wi-Fi, mobile companies), so the limit for an address is wide
// and only wrong tries count. Each mobile number has its own small limit.
const wrongOnly = { skipSuccessfulRequests: true };
export const loginLimits = [limiter(300, byIp, wrongOnly), limiter(10, byMobile, wrongOnly)];

export const authRoutes = Router();

authRoutes.post('/register', limiter(200, byIp), async (req, res) => {
  const { password, ...details } = parse(registerSchema, req.body);
  if (await db.user.findUnique({ where: { mobile: details.mobile } })) {
    throw new ApiError(409, 'MOBILE_TAKEN', 'This mobile number already has an account.', { mobile: 'mobileTaken' });
  }
  const user = await db.user.create({ data: { ...details, passwordHash: await hashPassword(password) } });
  res.status(201).json(session(user));
});

authRoutes.post('/login', ...loginLimits, async (req, res) => res.json(await signIn('FARMER', req.body)));

const anyState = requireUser(null, { allowPasswordChange: true });
authRoutes.get('/me', anyState, (req, res) => res.json({ user: userView(req.user) }));

authRoutes.patch('/me', requireUser('FARMER'), async (req, res) => {
  const user = await db.user.update({ where: { id: req.user.id }, data: parse(profileSchema, req.body) });
  res.json({ user: userView(user) });
});

authRoutes.post('/change-password', anyState, async (req, res) => {
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
  if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) {
    throw new ApiError(400, 'WRONG_PASSWORD', 'The current password is wrong.', { currentPassword: 'wrongPassword' });
  }
  const user = await db.user.update({
    where: { id: req.user.id },
    data: {
      passwordHash: await hashPassword(newPassword),
      mustChangePassword: false,
      tokenVersion: { increment: 1 },
    },
  });
  res.json(session(user));
});

/**
 * Deletes the farmer, every record and every bill photo. Nothing is kept, so it cannot be undone.
 * A temporary password from support is enough, so a farmer without the app can do it on the website.
 */
authRoutes.post('/delete-account', requireUser('FARMER', { allowPasswordChange: true }), limiter(10, (req) => req.user.id), async (req, res) => {
  const { password } = parse(deleteAccountSchema, req.body);
  if (!(await bcrypt.compare(password, req.user.passwordHash))) {
    throw new ApiError(400, 'WRONG_PASSWORD', 'The password is wrong.', { password: 'wrongPassword' });
  }
  const { id } = req.user;
  const own = { farmerId: id };
  const photoKeys = async (client) =>
    (await client.purchase.findMany({ where: { ...own, photoKey: { not: null } }, select: { photoKey: true } })).map((p) => p.photoKey);
  // Files go first. If one cannot be deleted, the account stays and the farmer can try again.
  const removed = new Set(await photoKeys(db));
  for (const key of removed) await removePhoto(key);
  const late = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id}::uuid FOR UPDATE`; // nothing new can be added from here on
    const keys = await photoKeys(tx);
    await tx.history.deleteMany({ where: own });
    await tx.payment.deleteMany({ where: own });
    await tx.purchase.deleteMany({ where: own });
    await tx.farm.deleteMany({ where: own });
    await tx.shop.deleteMany({ where: own });
    await tx.user.deleteMany({ where: { id } });
    return keys.filter((key) => !removed.has(key));
  }, { timeout: 30_000 });
  for (const key of late) await removePhoto(key).catch(console.error);
  res.json({ deleted: true });
});
