import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';

/** 32 random bytes, shown to the admin once (constitución §2: only the hash is stored). */
export function generateKey() {
  return randomBytes(32).toString('base64url');
}

/** HMAC-SHA256 with GPS_KEY_PEPPER, as hex (gps_devices.key_hash). */
export function hashKey(key) {
  return createHmac('sha256', env.GPS_KEY_PEPPER).update(key).digest('hex');
}

/** Constant-time comparison of a presented key against the stored hash. */
export function verifyKey(key, storedHash) {
  if (typeof key !== 'string' || typeof storedHash !== 'string' || storedHash.length !== 64) {
    return false;
  }
  const presented = Buffer.from(hashKey(key), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return presented.length === stored.length && timingSafeEqual(presented, stored);
}
