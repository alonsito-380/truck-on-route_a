import { withTransaction } from '../../config/db.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as assignmentModel from '../../models/assignmentModel.js';
import * as routeModel from '../../models/routeModel.js';
import * as shiftModel from '../../models/shiftModel.js';
import * as truckModel from '../../models/truckModel.js';
import * as userModel from '../../models/userModel.js';
import { emitToUser } from '../../sockets/emitters.js';
import { isDuplicateKey } from '../../utils/sql.js';
import { record } from '../audit/auditService.js';

export async function findDriverOrFail(driverId) {
  const driver = await userModel.findById(driverId);
  if (!driver || driver.role !== 'driver' || driver.status === 'deleted') {
    throw new AppError(404, 'NOT_FOUND', 'No encontramos ese chofer');
  }
  return driver;
}

/**
 * The weekly schedule is informative (FR-051): a shift that does not match the current
 * assignment of its route is saved anyway and reported as a warning.
 */
async function conflictsWithAssignments(driverId, shifts, schedules) {
  const warnings = [];
  for (const shift of shifts) {
    const schedule = schedules.get(shift.routeScheduleId);
    const assignment = await assignmentModel.findActiveByRoute(schedule.routeId);
    if (assignment && (assignment.driverId !== driverId || assignment.truckId !== shift.truckId)) {
      warnings.push({ weekday: schedule.weekday, code: 'SHIFT_CONFLICTS_ASSIGNMENT' });
    }
  }
  return warnings;
}

/** Replaces the driver's week: shifts are [{ routeScheduleId, truckId }]. */
export async function replaceShifts(driverId, shifts, adminId) {
  await findDriverOrFail(driverId);

  const ids = shifts.map((s) => s.routeScheduleId);
  const schedules = new Map((await routeModel.findSchedulesByIds(ids)).map((s) => [s.id, s]));
  const unknown = ids.find((id) => !schedules.has(id));
  if (unknown !== undefined) {
    throw new AppError(422, 'BUSINESS_RULE', 'Uno de los días elegidos ya no existe en la ruta');
  }

  const weekdays = new Set();
  for (const shift of shifts) {
    const { weekday } = schedules.get(shift.routeScheduleId);
    if (weekdays.has(weekday)) {
      throw new AppError(422, 'BUSINESS_RULE', 'El chofer no puede tener dos turnos el mismo día');
    }
    weekdays.add(weekday);
  }

  for (const truckId of new Set(shifts.map((s) => s.truckId))) {
    const truck = await truckModel.findById(truckId);
    if (!truck || truck.status === 'retired') {
      throw new AppError(422, 'BUSINESS_RULE', 'Uno de los camiones elegidos no existe');
    }
  }

  const taken = (await shiftModel.listByRouteSchedule(ids)).find((s) => s.driverId !== driverId);
  if (taken) {
    throw new AppError(
      409,
      'CONFLICT',
      `Otro chofer ya tiene el turno de ${taken.route.name} ese día`,
    );
  }

  const warnings = await conflictsWithAssignments(driverId, shifts, schedules);

  await withTransaction(async (conn) => {
    try {
      await shiftModel.replaceForDriver(conn, driverId, shifts);
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new AppError(409, 'CONFLICT', 'Otro chofer acaba de tomar uno de esos turnos');
      }
      throw error;
    }
    await record(conn, {
      userId: adminId,
      action: 'shift.update',
      entityType: 'user',
      entityId: driverId,
      details: { shifts },
    });
  });

  emitToUser(driverId, 'schedule:changed', { driverId });
  return { shifts: await shiftModel.listByDriver(driverId), warnings };
}
