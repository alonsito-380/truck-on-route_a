import { withTransaction } from '../../config/db.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as sessionModel from '../../models/sessionModel.js';
import * as userModel from '../../models/userModel.js';
import { record } from '../../services/audit/auditService.js';
import { hashPassword } from '../../services/auth/passwordService.js';
import { disconnectSession } from '../../sockets/emitters.js';
import { isDuplicateKey } from '../../utils/sql.js';

async function findOrFail(id) {
  const user = await userModel.findAdminById(id);
  if (!user || user.status === 'deleted') {
    throw new AppError(404, 'NOT_FOUND', 'No encontramos ese usuario');
  }
  return user;
}

export async function list(req, res) {
  const { role, status, q, page, pageSize } = req.valid.query;
  const { items, total } = await userModel.listAdmin({ role, status, q, page, pageSize });
  return res.json({ items, page, pageSize, total });
}

/** Drivers and admins are created here; citizens only sign up from the app (FR-006). */
export async function create(req, res) {
  const { role, fullName, phone, email, password } = req.valid.body;
  const passwordHash = await hashPassword(password);
  let id;
  try {
    id = await withTransaction(async (conn) => {
      const userId = await userModel.insert({ role, fullName, phone, email, passwordHash }, conn);
      await record(conn, {
        userId: req.user.id,
        action: 'user.create',
        entityType: 'user',
        entityId: userId,
        details: { role },
      });
      return userId;
    });
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new AppError(409, 'CONFLICT', 'Ya existe una cuenta con ese correo', {
        email: 'Ya existe una cuenta con ese correo',
      });
    }
    throw error;
  }
  return res.status(201).json(await userModel.findAdminById(id));
}

function auditAction({ disabling, roleChanged }) {
  if (disabling) return 'user.disable';
  if (roleChanged) return 'user.role_change';
  return 'user.update';
}

/**
 * Disabling (FR-008) or changing the role closes every session of the user, so the new
 * permissions apply at once. An admin cannot disable themselves or change their own role, and
 * a driver with a route assigned must be unassigned first.
 */
export async function update(req, res) {
  const { id } = req.valid.params;
  const before = await findOrFail(id);
  const { fullName, phone, role, status } = req.valid.body;
  const disabling = status === 'disabled' && before.status !== 'disabled';
  const roleChanged = role !== undefined && role !== before.role;

  if (id === req.user.id && (disabling || roleChanged)) {
    throw new AppError(422, 'BUSINESS_RULE', 'No puedes desactivar tu cuenta ni cambiar tu rol');
  }
  if ((disabling || roleChanged) && before.route) {
    throw new AppError(409, 'CONFLICT', 'Quita la ruta asignada a este chofer antes del cambio');
  }

  const revoked = await withTransaction(async (conn) => {
    await userModel.updateAdminFields(conn, id, { fullName, phone, role, status });
    const sessionIds =
      disabling || roleChanged ? await sessionModel.revokeAllForUser(id, conn) : [];
    await record(conn, {
      userId: req.user.id,
      action: auditAction({ disabling, roleChanged }),
      entityType: 'user',
      entityId: id,
      details: roleChanged
        ? { fields: Object.keys(req.valid.body), from: before.role, to: role }
        : { fields: Object.keys(req.valid.body) },
    });
    return sessionIds;
  });
  for (const sessionId of revoked) disconnectSession(id, sessionId);
  return res.json(await userModel.findAdminById(id));
}
