import jwt from 'jsonwebtoken';
import { mayDo, todayIST } from '@hishob/shared';
import { config } from '../config.js';
import { db } from './db.js';
import { ApiError } from './errors.js';

const OPTIONS = { algorithms: ['HS256'], audience: 'hishob' };

export const signToken = (user) =>
  jwt.sign({ v: user.tokenVersion }, config.jwtSecret, { subject: user.id, audience: 'hishob', expiresIn: '30d' });

const unauthorized = () => new ApiError(401, 'SIGN_IN', 'Please sign in again.');

/** Farmers and admins are kept apart: a token for one never opens the other's routes. */
export function requireUser(role, { allowPasswordChange = false } = {}) {
  return async (req, _res, next) => {
    const token = req.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw unauthorized();
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, OPTIONS);
    } catch {
      throw unauthorized();
    }
    const user = await db.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive || user.tokenVersion !== payload.v) throw unauthorized();
    if (role && user.role !== role) throw new ApiError(403, 'NOT_ALLOWED', 'You cannot open this.');
    if (user.mustChangePassword && !allowPasswordChange) {
      throw new ApiError(403, 'PASSWORD_CHANGE_REQUIRED', 'Set a new password to continue.');
    }
    await noteUse(user);
    req.user = user;
    next();
  };
}

/** Remembers when the account was used, at most once an hour, and counts each farmer once a day. */
async function noteUse({ id, role, lastSeenAt }) {
  const now = new Date();
  const newDay = !lastSeenAt || todayIST(lastSeenAt) !== todayIST(now);
  if (!newDay && now - lastSeenAt < 3600_000) return;
  // Only the first of several requests at the same moment changes the row, so nobody is counted twice.
  const { count } = await db.user.updateMany({ where: { id, lastSeenAt }, data: { lastSeenAt: now } });
  if (count && newDay && role === 'FARMER') {
    await db.$executeRaw`INSERT INTO "UsageDay" (day, farmers) VALUES (${todayIST(now)}::date, 1) ON CONFLICT (day) DO UPDATE SET farmers = "UsageDay".farmers + 1`;
  }
}

/** For admins: opens a route only with one of these rights. The main admin may do everything. */
export const allow = (...rights) => (req, _res, next) => {
  if (!mayDo(req.user, ...rights)) throw new ApiError(403, 'NO_RIGHT', 'Your login does not allow this. Ask the main admin.');
  next();
};
