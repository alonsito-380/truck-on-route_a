import { execute } from '../config/db.js';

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
