import { execute } from '../config/db.js';
import { escapeLike } from '../utils/sql.js';

function toUser(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    role: row.role,
    status: row.status,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    passwordHash: row.password_hash,
    photoPath: row.photo_path,
    notificationsEnabled: Boolean(row.notifications_enabled),
    remindersEnabled: Boolean(row.reminders_enabled),
    theme: row.theme,
    privacyAcceptedAt: row.privacy_accepted_at,
    privacyVersion: row.privacy_version,
    createdAt: row.created_at,
    deletedAt: row.deleted_at,
  };
}

export async function findByEmail(email, conn) {
  const rows = await execute(
    `SELECT id, role, status, full_name, phone, email, password_hash, photo_path,
       notifications_enabled, reminders_enabled, theme, privacy_accepted_at, privacy_version,
       created_at, deleted_at
     FROM users WHERE email = ? LIMIT 1`,
    [email.toLowerCase()],
    conn,
  );
  return toUser(rows[0]);
}

export async function findById(id, conn) {
  const rows = await execute(
    `SELECT id, role, status, full_name, phone, email, password_hash, photo_path,
       notifications_enabled, reminders_enabled, theme, privacy_accepted_at, privacy_version,
       created_at, deleted_at
     FROM users WHERE id = ? LIMIT 1`,
    [id],
    conn,
  );
  return toUser(rows[0]);
}

/** Inserts a user and returns its id. */
export async function insert(user, conn) {
  const result = await execute(
    `INSERT INTO users
       (role, status, full_name, phone, email, password_hash, privacy_accepted_at, privacy_version)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.role,
      user.status ?? 'active',
      user.fullName,
      user.phone ?? null,
      user.email.toLowerCase(),
      user.passwordHash,
      user.privacyAcceptedAt ?? null,
      user.privacyVersion ?? null,
    ],
    conn,
  );
  return Number(result.insertId);
}

/** Updates only the fields that are provided (undefined keeps the current value). */
export async function updateFields(id, fields, conn) {
  const value = (v) => (v === undefined ? null : v);
  const flag = (v) => (v === undefined ? null : Number(Boolean(v)));
  await execute(
    `UPDATE users SET
       full_name = COALESCE(?, full_name),
       phone = COALESCE(?, phone),
       email = COALESCE(?, email),
       notifications_enabled = COALESCE(?, notifications_enabled),
       reminders_enabled = COALESCE(?, reminders_enabled),
       theme = COALESCE(?, theme)
     WHERE id = ?`,
    [
      value(fields.fullName),
      value(fields.phone),
      fields.email === undefined ? null : fields.email.toLowerCase(),
      flag(fields.notificationsEnabled),
      flag(fields.remindersEnabled),
      value(fields.theme),
      id,
    ],
    conn,
  );
}

/**
 * Ids of the citizens who should get an arrival notice for a colonia: home address in it, account
 * active and notices on (FR-030). With `type` and `serviceDate`, those already notified that day
 * are left out.
 */
export async function listNotifiableCitizensInColonia(coloniaId, { type, serviceDate } = {}) {
  const rows = await execute(
    `SELECT u.id
     FROM addresses a
     JOIN users u ON u.id = a.user_id
     LEFT JOIN notification_logs n
       ON n.user_id = u.id AND n.type = ? AND n.service_date = ?
     WHERE a.colonia_id = ? AND u.role = 'citizen' AND u.status = 'active'
       AND u.notifications_enabled = 1 AND n.id IS NULL`,
    [type ?? null, serviceDate ?? null, coloniaId],
  );
  return rows.map((row) => Number(row.id));
}

// Fields the panel may show; never the password hash.
const ADMIN_FIELDS = `u.id, u.role, u.status, u.full_name, u.phone, u.email, u.created_at,
  a.route_id AS active_route_id, r.name AS route_name`;
const ADMIN_FROM = `FROM users u
  LEFT JOIN route_assignments a ON a.driver_id = u.id AND a.unassigned_at IS NULL
  LEFT JOIN routes r ON r.id = a.route_id`;

function toAdminUser(row) {
  return {
    id: Number(row.id),
    role: row.role,
    status: row.status,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    createdAt: row.created_at,
    route: row.active_route_id ? { id: Number(row.active_route_id), name: row.route_name } : null,
  };
}

/**
 * Users for the panel, filtered by role, status and name/email, newest first.
 * Deleted accounts are anonymized, so they are only listed when asked for by status.
 */
export async function listAdmin({ role, status, q, page = 1, pageSize = 25 }) {
  const where = [
    '(? IS NULL OR u.role = ?)',
    "(? IS NULL OR u.status = ?) AND (? IS NOT NULL OR u.status <> 'deleted')",
  ];
  const params = [role ?? null, role ?? null, status ?? null, status ?? null, status ?? null];
  if (q) {
    where.push('(u.full_name LIKE ? OR u.email LIKE ?)');
    const like = '%' + escapeLike(q) + '%';
    params.push(like, like);
  }
  const whereSql = ' WHERE ' + where.join(' AND ');
  const [{ total }] = await execute('SELECT COUNT(*) AS total ' + ADMIN_FROM + whereSql, params);
  const offset = (page - 1) * pageSize;
  const rows = await execute(
    'SELECT ' +
      ADMIN_FIELDS +
      ' ' +
      ADMIN_FROM +
      whereSql +
      ' ORDER BY u.created_at DESC, u.id DESC LIMIT ? OFFSET ?',
    [...params, pageSize, offset],
  );
  return { items: rows.map(toAdminUser), total: Number(total) };
}

export async function findAdminById(id, conn) {
  const rows = await execute(
    'SELECT ' + ADMIN_FIELDS + ' ' + ADMIN_FROM + ' WHERE u.id = ? LIMIT 1',
    [id],
    conn,
  );
  return rows[0] ? toAdminUser(rows[0]) : null;
}

/** Changes made by an admin: name, phone, role and/or status. */
export async function updateAdminFields(conn, id, { fullName, phone, role, status }) {
  await execute(
    `UPDATE users SET
       full_name = COALESCE(?, full_name),
       phone = COALESCE(?, phone),
       role = COALESCE(?, role),
       status = COALESCE(?, status)
     WHERE id = ?`,
    [fullName ?? null, phone ?? null, role ?? null, status ?? null, id],
    conn,
  );
}

export async function updatePasswordHash(id, passwordHash, conn) {
  await execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id], conn);
}

export async function updatePhotoPath(id, photoPath, conn) {
  await execute('UPDATE users SET photo_path = ? WHERE id = ?', [photoPath, id], conn);
}

/**
 * FR-056: the row stays (audit logs point to it) but without personal data or preferences, so
 * the same email can sign up again.
 */
export async function anonymize(conn, id, at = new Date()) {
  await execute(
    `UPDATE users SET status = 'deleted', full_name = NULL, phone = NULL, email = NULL,
       password_hash = NULL, photo_path = NULL, notifications_enabled = 0,
       reminders_enabled = 0, theme = 'system', deleted_at = ?
     WHERE id = ?`,
    [at, id],
    conn,
  );
}

/** Records the accepted privacy notice (version and moment). */
export async function setPrivacyAcceptance(id, version, at) {
  await execute('UPDATE users SET privacy_version = ?, privacy_accepted_at = ? WHERE id = ?', [
    version,
    at,
    id,
  ]);
}
