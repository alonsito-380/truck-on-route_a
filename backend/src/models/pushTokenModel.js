import { execute } from '../config/db.js';

/** A token belongs to one session: registering it again moves it to the new one. */
export async function upsert(userId, sessionId, token) {
  await execute(
    `INSERT INTO push_tokens (user_id, session_id, expo_push_token) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), session_id = VALUES(session_id)`,
    [userId, sessionId, token],
  );
}

/** [{ userId, token }] of the given users. */
export async function listForUsers(userIds) {
  if (userIds.length === 0) return [];
  const rows = await execute(
    `SELECT user_id, expo_push_token FROM push_tokens
     WHERE user_id MEMBER OF (CAST(? AS JSON))`,
    [JSON.stringify(userIds)],
  );
  return rows.map((row) => ({ userId: Number(row.user_id), token: row.expo_push_token }));
}

export async function deleteByToken(token) {
  await execute('DELETE FROM push_tokens WHERE expo_push_token = ?', [token]);
}

export async function deleteByUser(conn, userId) {
  await execute('DELETE FROM push_tokens WHERE user_id = ?', [userId], conn);
}
