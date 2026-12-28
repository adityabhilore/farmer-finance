import { createReadStream } from 'node:fs';
import { copyFile, mkdir, open, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ApiError } from './errors.js';

const uploadDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');
const LINK_SECONDS = 600;
if (config.cloudinary) cloudinary.config(config.cloudinary);

/** Looks at the file's first bytes, because the name and type sent by a client can be false. */
export function detectFormat(buffer) {
  if (buffer.length < 12) return null;
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (buffer.toString('latin1', 0, 5) === '%PDF-') return 'pdf';
  return null;
}

async function firstBytes(path) {
  const file = await open(path);
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(12), 0, 12, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

/** Keeps the file at this path as a bill photo or PDF. The caller removes the file it gave. */
export async function savePhoto(path) {
  const format = detectFormat(await firstBytes(path));
  if (!format) throw new ApiError(400, 'BAD_PHOTO', 'Use a JPG, PNG, WebP or PDF file.');
  if (!config.cloudinary) {
    const name = `${randomUUID()}.${format}`;
    await mkdir(uploadDir, { recursive: true });
    await copyFile(path, join(uploadDir, name));
    return `local:${name}`;
  }
  const result = await new Promise((resolve, reject) => {
    // "authenticated" files cannot be opened without a signed link.
    const to = cloudinary.uploader.upload_stream(
      { type: 'authenticated', folder: 'hishob/bills', resource_type: 'image' },
      (error, r) => (error ? reject(new ApiError(502, 'PHOTO_FAILED', 'The bill photo could not be saved. Try again.')) : resolve(r)),
    );
    createReadStream(path).on('error', reject).pipe(to);
  });
  return `cloudinary:${result.public_id}.${result.format}`;
}

const split = (key) => [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];

/** Deletes the file for good. A file that is already gone is not an error. */
export async function removePhoto(key) {
  const [store, name] = split(key);
  if (store !== 'cloudinary') return rm(join(uploadDir, basename(name)), { force: true });
  const { result } = await cloudinary.uploader.destroy(name.slice(0, name.lastIndexOf('.')), {
    type: 'authenticated', resource_type: 'image', invalidate: true,
  });
  if (result !== 'ok' && result !== 'not found') throw new Error(`Cloudinary did not delete a bill photo: ${result}`);
}

/** A link that works for 10 minutes, or for as long as `seconds` says. */
export function photoLink(key, baseUrl, seconds = LINK_SECONDS) {
  const [store, name] = split(key);
  if (store === 'cloudinary') {
    const dot = name.lastIndexOf('.');
    return cloudinary.utils.private_download_url(name.slice(0, dot), name.slice(dot + 1), {
      type: 'authenticated',
      resource_type: 'image',
      expires_at: Math.floor(Date.now() / 1000) + seconds,
    });
  }
  const token = jwt.sign({ name }, config.jwtSecret, { audience: 'hishob-file', expiresIn: seconds });
  return `${baseUrl}/api/files/${token}`;
}

export function localPhotoPath(token) {
  try {
    const { name } = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], audience: 'hishob-file' });
    return { root: uploadDir, name: basename(name) };
  } catch {
    throw new ApiError(404, 'NOT_FOUND', 'This photo link has expired.');
  }
}
