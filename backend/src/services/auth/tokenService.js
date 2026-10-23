import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';

const ALGORITHM = 'HS256';

/** Short-lived access token. `sid` ties it to a session so it can be revoked. */
export function signAccess({ sub, role, sid }) {
  return jwt.sign({ role, sid }, env.JWT_ACCESS_SECRET, {
    subject: String(sub),
    expiresIn: env.JWT_ACCESS_TTL,
    algorithm: ALGORITHM,
  });
}

/**
 * Verifies with the current secret and, during a rotation, with the previous one.
 * Returns { sub, role, sid } or null.
 */
export function verifyAccess(token) {
  const secrets = [env.JWT_ACCESS_SECRET, env.JWT_ACCESS_SECRET_PREVIOUS].filter(Boolean);
  for (const secret of secrets) {
    try {
      const payload = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
      return { sub: Number(payload.sub), role: payload.role, sid: payload.sid };
    } catch {
      // Try the next secret.
    }
  }
  return null;
}

/** Opaque refresh token; only its hash is stored. */
export function newRefreshToken() {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}
