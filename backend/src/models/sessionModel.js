import { execute } from '../config/db.js';

function toSession(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: Number(row.user_id),
    client: row.client,
    deviceLabel: row.device_label,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
    userRole: row.role,
    userStatus: row.status,
  };
}

export async function create(session, conn) {
  const now = new Date();
  await execute(
    `INSERT INTO sessions
       (id, user_id, client, device_label, refresh_token_hash, created_at, last_used_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      session.id,
      session.userId,
      session.client,
      session.deviceLabel,
      session.refreshTokenHash,
      now,
      now,
    ],
    conn,
  );
}

/** Session that is not revoked and belongs to an active user, with the user's role. */
export async function findActiveById(id) {
  const rows = await execute(
    `SELECT s.id, s.user_id, s.client, s.device_label, s.created_at, s.last_used_at,
            s.revoked_at, u.role, u.status
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.revoked_at IS NULL AND u.status = 'active'
     LIMIT 1`,
    [id],
  );
  return toSession(rows[0]);
}

export async function findByRefreshHash(hash) {
  const rows = await execute(
    `SELECT s.id, s.user_id, s.client, s.device_label, s.created_at, s.last_used_at,
            s.revoked_at, u.role, u.status
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.refresh_token_hash = ?
     LIMIT 1`,
    [hash],
  );
  return toSession(rows[0]);
}

/**
 * Replaces the refresh token only if the old one is still current, so two concurrent refreshes
 * with the same token cannot both succeed. Returns true when it rotated.
 */
export async function rotateRefresh(id, oldHash, newHash) {
  const result = await execute(
    `UPDATE sessions SET refresh_token_hash = ?, last_used_at = ?
     WHERE id = ? AND refresh_token_hash = ? AND revoked_at IS NULL`,
    [newHash, new Date(), id, oldHash],
  );
  return result.affectedRows === 1;
}

export async function revoke(id, conn) {
  await execute(
    'UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
    [new Date(), id],
    conn,
  );
}

/** Revokes every open session of a user and returns their ids. */
export async function revokeAllForUser(userId, conn) {
  const rows = await execute(
    'SELECT id FROM sessions WHERE user_id = ? AND revoked_at IS NULL',
    [userId],
    conn,
  );
  await execute(
    'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL',
    [new Date(), userId],
    conn,
  );
  return rows.map((row) => row.id);
}

export async function listForUser(userId) {
  const rows = await execute(
    `SELECT id, user_id, client, device_label, created_at, last_used_at, revoked_at
     FROM sessions
     WHERE user_id = ? AND revoked_at IS NULL
     ORDER BY last_used_at DESC`,
    [userId],
  );
  return rows.map(toSession);
}

/** Revokes one of the user's own sessions; false when it is not theirs or already closed. */
export async function revokeForUser(userId, id) {
  const result = await execute(
    'UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL',
    [new Date(), id, userId],
  );
  return result.affectedRows === 1;
}

/** Deletes every session of the user (account deletion) and returns the ids that were open. */
export async function deleteAllForUser(conn, userId) {
  const rows = await execute(
    'SELECT id FROM sessions WHERE user_id = ? AND revoked_at IS NULL',
    [userId],
    conn,
  );
  await execute('DELETE FROM sessions WHERE user_id = ?', [userId], conn);
  return rows.map((row) => row.id);
}
