import { execute } from '../config/db.js';

function toFaq(row) {
  return {
    id: Number(row.id),
    question: row.question,
    answer: row.answer,
    position: Number(row.position),
    isPublished: Boolean(row.is_published),
    updatedAt: row.updated_at,
  };
}

/** FAQs in order; only the published ones unless `all` (panel). */
export async function listFaqs({ all = false } = {}) {
  const rows = await execute(
    `SELECT id, question, answer, position, is_published, updated_at FROM faqs
     WHERE ? OR is_published = 1
     ORDER BY position, id`,
    [all ? 1 : 0],
  );
  return rows.map(toFaq);
}

export async function findFaq(id, conn) {
  const rows = await execute(
    'SELECT id, question, answer, position, is_published, updated_at FROM faqs WHERE id = ?',
    [id],
    conn,
  );
  return rows[0] ? toFaq(rows[0]) : null;
}

export async function insertFaq(conn, { question, answer, position, isPublished }) {
  const result = await execute(
    'INSERT INTO faqs (question, answer, position, is_published) VALUES (?, ?, ?, ?)',
    [question, answer, position, Number(isPublished)],
    conn,
  );
  return Number(result.insertId);
}

/** Updates only the fields that are provided. */
export async function updateFaq(conn, id, { question, answer, position, isPublished }) {
  await execute(
    `UPDATE faqs SET question = COALESCE(?, question), answer = COALESCE(?, answer),
       position = COALESCE(?, position), is_published = COALESCE(?, is_published)
     WHERE id = ?`,
    [
      question ?? null,
      answer ?? null,
      position ?? null,
      isPublished === undefined ? null : Number(isPublished),
      id,
    ],
    conn,
  );
}

export async function deleteFaq(conn, id) {
  await execute('DELETE FROM faqs WHERE id = ?', [id], conn);
}

export async function findContact() {
  const rows = await execute('SELECT phone, email, office_hours FROM contact_info WHERE id = 1');
  const row = rows[0];
  return row ? { phone: row.phone, email: row.email, officeHours: row.office_hours } : null;
}

export async function saveContact(conn, { phone, email, officeHours }) {
  await execute(
    `INSERT INTO contact_info (id, phone, email, office_hours) VALUES (1, ?, ?, ?)
     ON DUPLICATE KEY UPDATE phone = VALUES(phone), email = VALUES(email),
       office_hours = VALUES(office_hours)`,
    [phone, email, officeHours ?? null],
    conn,
  );
}
