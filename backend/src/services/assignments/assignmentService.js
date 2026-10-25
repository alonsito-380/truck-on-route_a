import { withTransaction } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as assignmentModel from '../../models/assignmentModel.js';
import * as routeModel from '../../models/routeModel.js';
import * as truckModel from '../../models/truckModel.js';
import * as userModel from '../../models/userModel.js';
import { refreshColoniaMembership } from '../../sockets/coloniaHandlers.js';
import { emitToAdmins, emitToColonia, emitToUser } from '../../sockets/emitters.js';
import { isDuplicateKey } from '../../utils/sql.js';
import { record } from '../audit/auditService.js';
import * as progressTracker from '../eta/progressTracker.js';

async function findRouteOrFail(routeId) {
  const route = await routeModel.findWithColonias(routeId);
  if (!route) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa ruta');
  return route;
}

/**
 * Tells everyone affected (contracts/socket-events.md) and moves the citizens' sockets to the
 * route rooms that are active now. Runs after the commit; a failure here is only logged.
 */
async function announce(route, payload, { previous, next }) {
  try {
    for (const colonia of route.colonias) {
      emitToColonia(colonia.id, 'assignment:changed', payload);
    }
    const driverIds = new Set([previous?.driverId, next?.driverId].filter(Boolean));
    for (const driverId of driverIds) emitToUser(driverId, 'assignment:changed', payload);
    emitToAdmins('assignment:changed', payload);

    for (const truckId of new Set([previous?.truckId, next?.truckId].filter(Boolean))) {
      progressTracker.reset(truckId);
    }
    for (const colonia of route.colonias) await refreshColoniaMembership(colonia.id);
  } catch (error) {
    logger.error({ err: { message: error.message }, routeId: route.id }, 'announce failed');
  }
}

/** Creates or replaces the assignment of a route (FR-048/049). Returns the new assignment. */
export async function assign(routeId, truckId, driverId, adminId) {
  const route = await findRouteOrFail(routeId);
  const now = new Date();

  const result = await withTransaction(async (conn) => {
    const truck = await truckModel.findForUpdate(conn, truckId);
    if (!truck || truck.status === 'retired') {
      throw new AppError(404, 'NOT_FOUND', 'No encontramos ese camión');
    }
    if (truck.status !== 'active') {
      throw new AppError(409, 'CONFLICT', `El camión ${truck.economicNumber} no está disponible`);
    }
    const driver = await userModel.findById(driverId, conn);
    if (!driver || driver.role !== 'driver') {
      throw new AppError(404, 'NOT_FOUND', 'No encontramos ese chofer');
    }
    if (driver.status !== 'active') {
      throw new AppError(409, 'CONFLICT', 'El chofer está desactivado');
    }

    const current = await assignmentModel.findActiveByRouteForUpdate(conn, routeId);
    if (current && current.truckId === truckId && current.driverId === driverId) {
      return { assignment: current, previous: current, changed: false };
    }
    const driverBusy = await assignmentModel.findActiveByDriver(driverId, conn);
    if (driverBusy && driverBusy.routeId !== routeId) {
      throw new AppError(409, 'CONFLICT', 'El chofer ya tiene otra ruta asignada');
    }

    if (current) await assignmentModel.close(conn, current.id, now);
    let id;
    try {
      id = await assignmentModel.insert(conn, {
        routeId,
        truckId,
        driverId,
        assignedBy: adminId,
        assignedAt: now,
      });
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new AppError(409, 'CONFLICT', `El camión ${truck.economicNumber} ya tiene otra ruta`);
      }
      throw error;
    }
    await record(conn, {
      userId: adminId,
      action: current ? 'assignment.replace' : 'assignment.assign',
      entityType: 'route',
      entityId: routeId,
      details: {
        truckId,
        driverId,
        previous: current ? { truckId: current.truckId, driverId: current.driverId } : null,
      },
    });
    return {
      assignment: { id, routeId, truckId, driverId, assignedAt: now },
      previous: current,
      changed: true,
    };
  });

  if (result.changed) {
    await announce(
      route,
      {
        routeId,
        action: result.previous ? 'replaced' : 'assigned',
        truckId,
        driverId,
        assignedAt: now.toISOString(),
      },
      { previous: result.previous, next: result.assignment },
    );
  }
  return result.assignment;
}

/** Removes the current assignment of a route. */
export async function unassign(routeId, adminId) {
  const route = await findRouteOrFail(routeId);
  const now = new Date();

  const previous = await withTransaction(async (conn) => {
    const current = await assignmentModel.findActiveByRouteForUpdate(conn, routeId);
    if (!current) throw new AppError(404, 'NOT_FOUND', 'Esta ruta no tiene asignación');
    await assignmentModel.close(conn, current.id, now);
    await record(conn, {
      userId: adminId,
      action: 'assignment.remove',
      entityType: 'route',
      entityId: routeId,
      details: { truckId: current.truckId, driverId: current.driverId },
    });
    return current;
  });

  await announce(
    route,
    { routeId, action: 'removed', truckId: null, driverId: null, assignedAt: null },
    { previous, next: null },
  );
}
