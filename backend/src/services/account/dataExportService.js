import { execute } from '../../config/db.js';
import * as addressModel from '../../models/addressModel.js';
import * as userModel from '../../models/userModel.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { POSITION_RETENTION_DAYS } from '../../config/constants.js';

const iso = (value) => (value ? new Date(value).toISOString() : null);

/**
 * Everything the system keeps about the user, in a readable JSON (derecho de acceso, ARCO, and
 * portability). The password hash, token hashes and photo bytes are never included.
 */
export async function exportUserData(userId, now = new Date()) {
  const user = await userModel.findById(userId);
  if (!user) throw new AppError(404, 'NOT_FOUND', 'No encontramos tu cuenta');

  const [address, sessions, notices, assignments] = await Promise.all([
    user.role === 'citizen' ? addressModel.findByUser(user.id) : null,
    execute(
      `SELECT client, device_label, created_at, last_used_at, revoked_at
       FROM sessions WHERE user_id = ? ORDER BY created_at DESC`,
      [user.id],
    ),
    execute(
      `SELECT n.type, n.service_date, n.sent_at, c.name AS colonia
       FROM notification_logs n JOIN colonias c ON c.id = n.colonia_id
       WHERE n.user_id = ? ORDER BY n.sent_at DESC LIMIT 500`,
      [user.id],
    ),
    user.role === 'driver'
      ? execute(
          `SELECT r.name AS route, t.economic_number AS truck, a.assigned_at, a.unassigned_at
           FROM route_assignments a
           JOIN routes r ON r.id = a.route_id
           JOIN trucks t ON t.id = a.truck_id
           WHERE a.driver_id = ? ORDER BY a.assigned_at DESC LIMIT 500`,
          [user.id],
        )
      : [],
  ]);

  return {
    generatedAt: now.toISOString(),
    account: {
      role: user.role,
      fullName: user.fullName ?? null,
      email: user.email ?? null,
      phone: user.phone ?? null,
      hasProfilePhoto: Boolean(user.photoPath),
      notificationsEnabled: user.notificationsEnabled,
      remindersEnabled: user.remindersEnabled,
      theme: user.theme,
      createdAt: iso(user.createdAt),
    },
    privacy: { acceptedAt: iso(user.privacyAcceptedAt), version: user.privacyVersion ?? null },
    address: address
      ? {
          text: address.addressText ?? null,
          colonia: address.colonia?.name ?? null,
          location: address.location ?? null,
        }
      : null,
    sessions: sessions.map((s) => ({
      client: s.client,
      device: s.device_label,
      createdAt: iso(s.created_at),
      lastUsedAt: iso(s.last_used_at),
      closedAt: iso(s.revoked_at),
    })),
    arrivalNotices: notices.map((n) => ({
      type: n.type,
      colonia: n.colonia,
      serviceDate:
        n.service_date instanceof Date ? n.service_date.toISOString().slice(0, 10) : n.service_date,
      sentAt: iso(n.sent_at),
    })),
    driverAssignments: assignments.map((a) => ({
      route: a.route,
      truck: a.truck,
      assignedAt: iso(a.assigned_at),
      unassignedAt: iso(a.unassigned_at),
    })),
    retention: {
      truckPositionsDays: POSITION_RETENTION_DAYS,
      note: `Las posiciones GPS de los camiones se borran automáticamente a los ${POSITION_RETENTION_DAYS} días.`,
    },
  };
}
