import jwt from 'jsonwebtoken';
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
    const hourAgo = Date.now() - 3600_000;
    if (!user.lastSeenAt || user.lastSeenAt.getTime() < hourAgo) {
      await db.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } });
    }
    req.user = user;
    next();
  };
}
