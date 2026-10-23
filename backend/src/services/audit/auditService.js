import * as auditLogModel from '../../models/auditLogModel.js';

// audit_logs must never contain personal data (LFPDPPP, constitución §5).
const FORBIDDEN_KEYS = new Set(['email', 'phone', 'fullName', 'password']);

function findForbiddenKey(value) {
  if (!value || typeof value !== 'object') return null;
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) return key;
    const found = findForbiddenKey(nested);
    if (found) return found;
  }
  return null;
}

/** Writes an audit row with the connection of the transaction being audited. */
export async function record(conn, { userId, action, entityType, entityId, details }) {
  const forbidden = findForbiddenKey(details);
  if (forbidden) {
    throw new Error(`audit details must not include personal data (${forbidden})`);
  }
  await auditLogModel.insert(conn, { userId, action, entityType, entityId, details });
}
