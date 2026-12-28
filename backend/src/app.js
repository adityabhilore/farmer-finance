import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import multer from 'multer';
import { config } from './config.js';
import { db } from './lib/db.js';
import { ApiError } from './lib/errors.js';
import { readSettings } from './lib/content.js';
import { localPhotoPath } from './lib/photos.js';
import { authRoutes } from './routes/auth.js';
import { recordRoutes } from './routes/records.js';
import { adminRoutes } from './routes/admin.js';

export const app = express();
if (config.isProduction) app.set('trust proxy', 1); // one proxy (host's load balancer) in front

app.use(helmet());
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: '200kb' }));

app.get('/api/health', async (_req, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ ok: true });
});
// Open to everyone: the support number, and the details in the privacy policy.
app.get('/api/app-info', async (_req, res) => res.json({ info: await readSettings() }));
app.get('/api/files/:token', (req, res) => {
  const { root, name } = localPhotoPath(req.params.token);
  res.set({ 'Cross-Origin-Resource-Policy': 'cross-origin', 'Cache-Control': 'private, max-age=600' });
  res.sendFile(name, { root });
});
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', recordRoutes);

app.use((_req, _res) => {
  throw new ApiError(404, 'NOT_FOUND', 'This page does not exist.');
});

app.use((error, _req, res, _next) => {
  if (res.headersSent) return res.end();
  let e = error;
  if (error instanceof multer.MulterError) {
    e = new ApiError(400, 'BAD_PHOTO', error.code === 'LIMIT_FILE_SIZE' ? 'The file must be under 8 MB.' : 'Send one bill photo or PDF.');
  } else if (error.type === 'entity.parse.failed') {
    e = new ApiError(400, 'INVALID', 'The request is not valid JSON.');
  } else if (error.code === 'P2002') {
    e = new ApiError(409, 'ALREADY_SAVED', 'This was already saved.');
  } else if (error.status === 404 || error.status === 413) {
    e = new ApiError(error.status, error.status === 404 ? 'NOT_FOUND' : 'TOO_BIG', error.status === 404 ? 'Not found.' : 'This is too large.');
  }
  if (!(e instanceof ApiError)) {
    console.error(error);
    e = new ApiError(500, 'SERVER_ERROR', 'Something went wrong on our side. Try again.');
  }
  res.status(e.status).json({ error: { code: e.code, message: e.message, fields: e.fields } });
});
