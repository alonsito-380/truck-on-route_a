import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.js';
import { s3Driver } from './s3Driver.js';

// Profile photos. Drivers share one interface: save(userId, webpBuffer) → relative path,
// read(relativePath) → Buffer | null, remove(relativePath). `disk` for development; `s3`
// (Cloudflare R2, deployment.md) lives in s3Driver.js.

function diskDriver(root) {
  const absolute = (relativePath) => {
    const full = path.resolve(root, relativePath);
    // Paths come from the database, but never leave the uploads folder.
    if (!full.startsWith(path.resolve(root) + path.sep)) throw new Error('invalid photo path');
    return full;
  };

  return {
    async save(userId, buffer) {
      const relativePath = path.posix.join('photos', String(userId), `${randomUUID()}.webp`);
      const full = absolute(relativePath);
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, buffer);
      return relativePath;
    },
    async read(relativePath) {
      try {
        return await readFile(absolute(relativePath));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },
    async remove(relativePath) {
      if (!relativePath) return;
      await rm(absolute(relativePath), { force: true });
    },
  };
}

function createDriver() {
  if (env.STORAGE_DRIVER === 's3') {
    return s3Driver({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    });
  }
  return diskDriver(env.UPLOADS_DIR);
}

let driver = null;
const current = () => (driver ??= createDriver());

export const photoStorage = {
  save: (userId, buffer) => current().save(userId, buffer),
  read: (relativePath) => current().read(relativePath),
  remove: (relativePath) => current().remove(relativePath),
};
