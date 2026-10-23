import { ulid } from 'ulid';
import * as sessionModel from '../../models/sessionModel.js';
import { hashToken, newRefreshToken, signAccess } from './tokenService.js';

/** Opens a session for a user and returns its tokens. Reused by login and register. */
export async function openSession(user, { client, deviceLabel }, conn) {
  const sessionId = ulid();
  const refreshToken = newRefreshToken();
  await sessionModel.create(
    {
      id: sessionId,
      userId: user.id,
      client,
      deviceLabel,
      refreshTokenHash: hashToken(refreshToken),
    },
    conn,
  );
  const accessToken = signAccess({ sub: user.id, role: user.role, sid: sessionId });
  return { sessionId, accessToken, refreshToken };
}

/**
 * Rotates a refresh token. Returns null when the token is unknown, already used, revoked or
 * belongs to an account that is no longer active.
 */
export async function refreshSession(refreshToken) {
  const oldHash = hashToken(refreshToken);
  const session = await sessionModel.findByRefreshHash(oldHash);
  if (!session || session.revokedAt || session.userStatus !== 'active') return null;

  const nextRefreshToken = newRefreshToken();
  const rotated = await sessionModel.rotateRefresh(
    session.id,
    oldHash,
    hashToken(nextRefreshToken),
  );
  if (!rotated) return null;

  return {
    session,
    accessToken: signAccess({ sub: session.userId, role: session.userRole, sid: session.id }),
    refreshToken: nextRefreshToken,
  };
}
