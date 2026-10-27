import { execute } from '../config/db.js';

/**
 * Records that a citizen got an arrival notice. The UNIQUE key (user, type, service date) makes
 * each type go out at most once a day: true only for the call that inserted the row.
 */
export async function tryInsert(userId, coloniaId, type, serviceDate) {
  const result = await execute(
    `INSERT IGNORE INTO notification_logs (user_id, colonia_id, type, service_date, sent_at)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, coloniaId, type, serviceDate, new Date()],
  );
  return result.affectedRows === 1;
}

/** Keeps the notices that were sent but without saying to whom (FR-056). */
export async function anonymizeUser(conn, userId) {
  await execute('UPDATE notification_logs SET user_id = NULL WHERE user_id = ?', [userId], conn);
}
