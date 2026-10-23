import { execute } from '../config/db.js';

/** Always called with the transaction connection of the audited operation. */
export async function insert(conn, row) {
  await execute(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      row.userId ?? null,
      row.action,
      row.entityType ?? null,
      row.entityId ?? null,
      row.details ? JSON.stringify(row.details) : null,
      new Date(),
    ],
    conn,
  );
}
