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

/** Audit log for the panel, newest first, with the name of the user who acted. */
export async function list({ from, to, userId, action, page = 1, pageSize = 25 }) {
  const whereSql = ` WHERE (? IS NULL OR l.created_at >= ?)
    AND (? IS NULL OR l.created_at < ?)
    AND (? IS NULL OR l.user_id = ?)
    AND (? IS NULL OR l.action = ?)`;
  const params = [from ?? null, from ?? null, to ?? null, to ?? null];
  params.push(userId ?? null, userId ?? null, action ?? null, action ?? null);
  const [{ total }] = await execute(
    'SELECT COUNT(*) AS total FROM audit_logs l' + whereSql,
    params,
  );
  const offset = (page - 1) * pageSize;
  const rows = await execute(
    `SELECT l.id, l.user_id, u.full_name, u.role, l.action, l.entity_type, l.entity_id,
            l.details, l.created_at
     FROM audit_logs l
     LEFT JOIN users u ON u.id = l.user_id` +
      whereSql +
      ' ORDER BY l.created_at DESC, l.id DESC LIMIT ? OFFSET ?',
    [...params, pageSize, offset],
  );
  return {
    total: Number(total),
    items: rows.map((row) => ({
      id: Number(row.id),
      user: row.user_id
        ? { id: Number(row.user_id), fullName: row.full_name, role: row.role }
        : null,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id === null ? null : Number(row.entity_id),
      details: typeof row.details === 'string' ? JSON.parse(row.details) : row.details,
      createdAt: row.created_at,
    })),
  };
}

/** Distinct actions, for the filter of the audit page. */
export async function listActions() {
  const rows = await execute('SELECT DISTINCT action FROM audit_logs ORDER BY action');
  return rows.map((row) => row.action);
}
