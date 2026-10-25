import { withTransaction } from '../../config/db.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as sessionModel from '../../models/sessionModel.js';
import * as userModel from '../../models/userModel.js';
import { record } from '../../services/audit/auditService.js';
import { hashPassword } from '../../services/auth/passwordService.js';
import { disconnectSession } from '../../sockets/emitters.js';
import { isDuplicateKey } from '../../utils/sql.js';

// A driver is "Activo" while they have a route assigned (US5), whatever their account status.
const toDriver = (user) => ({ ...user, workStatus: user.route ? 'active' : 'inactive' });

async function findOrFail(id) {
  const user = await userModel.findAdminById(id);
  if (!user || user.role !== 'driver' || user.status === 'deleted') {
    throw new AppError(404, 'NOT_FOUND', 'No encontramos ese chofer');
  }
  return user;
}

export async function list(req, res) {
  const { status, q, page, pageSize } = req.valid.query;
  const { items, total } = await userModel.listAdmin({ role: 'driver', status, q, page, pageSize });
  return res.json({ items: items.map(toDriver), page, pageSize, total });
}

export async function getById(req, res) {
  return res.json(toDriver(await findOrFail(req.valid.params.id)));
}

/** Drivers are always created with the driver role; the admin gives them their password. */
export async function create(req, res) {
  const { fullName, phone, email, password } = req.valid.body;
  const passwordHash = await hashPassword(password);
  let id;
  try {
    id = await withTransaction(async (conn) => {
      const userId = await userModel.insert(
        { role: 'driver', fullName, phone, email, passwordHash },
        conn,
      );
      await record(conn, {
        userId: req.user.id,
        action: 'user.create',
        entityType: 'user',
        entityId: userId,
        details: { role: 'driver' },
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
  return res.status(201).json(toDriver(await userModel.findAdminById(id)));
}

/** Disabling a driver closes their sessions (FR-008); they must not have a route assigned. */
export async function update(req, res) {
  const { id } = req.valid.params;
  const before = await findOrFail(id);
  const { fullName, phone, status } = req.valid.body;
  const disabling = status === 'disabled' && before.status !== 'disabled';
  if (disabling && before.route) {
    throw new AppError(409, 'CONFLICT', 'Quita la ruta asignada antes de desactivar al chofer');
  }

  const revoked = await withTransaction(async (conn) => {
    await userModel.updateAdminFields(conn, id, { fullName, phone, status });
    const sessionIds = disabling ? await sessionModel.revokeAllForUser(id, conn) : [];
    await record(conn, {
      userId: req.user.id,
      action: disabling ? 'user.disable' : 'user.update',
      entityType: 'user',
      entityId: id,
      details: { fields: Object.keys(req.valid.body) },
    });
    return sessionIds;
  });
  for (const sessionId of revoked) disconnectSession(id, sessionId);
  return res.json(toDriver(await userModel.findAdminById(id)));
}
