import { execute } from '../config/db.js';

function toReset(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    codeHash: row.code_hash,
    expiresAt: row.expires_at,
    attempts: Number(row.attempts),
  };
}

export async function create(conn, { userId, codeHash, expiresAt }) {
  await execute(
    'INSERT INTO password_resets (user_id, code_hash, expires_at) VALUES (?, ?, ?)',
    [userId, codeHash, expiresAt],
    conn,
  );
}

/** A new request invalidates the previous ones (data-model.md). */
export async function invalidateForUser(conn, userId, at = new Date()) {
  await execute(
    'UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL',
    [at, userId],
    conn,
  );
}

/** The user's open, unexpired request with attempts left, locked for the transaction. */
export async function findValid(conn, userId, { maxAttempts, now = new Date() }) {
  const rows = await execute(
    `SELECT id, user_id, code_hash, expires_at, attempts
     FROM password_resets
     WHERE user_id = ? AND used_at IS NULL AND expires_at > ? AND attempts < ?
     ORDER BY id DESC LIMIT 1 FOR UPDATE`,
    [userId, now, maxAttempts],
    conn,
  );
  return toReset(rows[0]);
}

export async function incrementAttempts(conn, id) {
  await execute('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?', [id], conn);
}

export async function markUsed(conn, id, at = new Date()) {
  await execute('UPDATE password_resets SET used_at = ? WHERE id = ?', [at, id], conn);
}

export async function deleteForUser(conn, userId) {
  await execute('DELETE FROM password_resets WHERE user_id = ?', [userId], conn);
}
