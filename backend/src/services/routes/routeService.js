import { withTransaction } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as assignmentModel from '../../models/assignmentModel.js';
import * as coloniaModel from '../../models/coloniaModel.js';
import * as routeModel from '../../models/routeModel.js';
import { refreshColoniaMembership } from '../../sockets/coloniaHandlers.js';
import { emitToAdmins, emitToRoute } from '../../sockets/emitters.js';
import { record } from '../audit/auditService.js';
import * as progressTracker from '../eta/progressTracker.js';
import { invalidate } from '../eta/routeCache.js';
import { computeColoniaSpan, lengthMeters } from '../eta/routeGeometry.js';

const MIN_PATH_LENGTH_M = 10;

/**
 * Stretch of the path inside each colonia. Every colonia must be crossed by the path (422
 * otherwise), and a warning is added when the order the truck enters them does not match the
 * order the admin chose.
 */
async function buildColoniaRows(path, colonias) {
  const ids = colonias.map((c) => c.coloniaId);
  const found = new Map((await coloniaModel.findManyWithZone(ids)).map((c) => [c.id, c]));
  const missing = ids.find((id) => !found.has(id));
  if (missing !== undefined) {
    throw new AppError(422, 'BUSINESS_RULE', `La colonia ${missing} no existe o fue dada de baja`);
  }

  const rows = [...colonias]
    .sort((a, b) => a.position - b.position)
    .map(({ coloniaId, position }) => {
      const colonia = found.get(coloniaId);
      const span = computeColoniaSpan(path, colonia.zone);
      if (!span) {
        throw new AppError(
          422,
          'BUSINESS_RULE',
          `El recorrido no pasa por la colonia ${colonia.name}`,
          { colonias: colonia.name },
        );
      }
      return { coloniaId, position, name: colonia.name, ...span };
    });

  const warnings = [];
  for (let i = 1; i < rows.length; i += 1) {
    if (rows[i].entryProgressM < rows[i - 1].entryProgressM) {
      warnings.push({ code: 'COLONIA_ORDER_MISMATCH', coloniaId: rows[i].coloniaId });
    }
  }
  return { rows, warnings };
}

/** After a route changes: fresh cache, clients reload, trucks re-anchor on the new path. */
async function afterRouteChange(routeId, coloniaIds) {
  invalidate(routeId);
  const payload = { routeId };
  emitToRoute(routeId, 'route:changed', payload);
  emitToAdmins('route:changed', payload);
  const assignment = await assignmentModel.findActiveByRoute(routeId);
  if (assignment) progressTracker.reset(assignment.truckId);
  for (const coloniaId of coloniaIds) {
    await refreshColoniaMembership(coloniaId).catch((error) =>
      logger.error({ err: { message: error.message }, coloniaId }, 'refresh membership failed'),
    );
  }
}

/**
 * Creates a route (routeId = null) or updates it. PATCH may send only some fields; the rest
 * keep their current value. Returns { route, warnings }.
 */
export async function createOrUpdate(routeId, input, adminId) {
  const current = routeId ? await routeModel.findAdminById(routeId) : null;
  if (routeId && !current) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa ruta');

  const name = input.name ?? current.name;
  const path = input.path ?? current.path;
  const colonias =
    input.colonias ?? current.colonias.map((c) => ({ coloniaId: c.id, position: c.position }));
  const schedules = input.schedules ?? current.schedules;

  const pathLengthM = Math.round(lengthMeters(path));
  if (pathLengthM < MIN_PATH_LENGTH_M) {
    throw new AppError(400, 'VALIDATION_ERROR', 'El recorrido es demasiado corto', {
      path: 'Dibuja un recorrido de al menos 10 metros',
    });
  }
  const { rows, warnings } = await buildColoniaRows(path, colonias);

  const id = await withTransaction(async (conn) => {
    let savedId = routeId;
    if (routeId) {
      await routeModel.update(conn, routeId, { name, path, pathLengthM });
    } else {
      savedId = await routeModel.insert(conn, { name, path, pathLengthM });
    }
    await routeModel.replaceColonias(conn, savedId, rows);
    await routeModel.replaceSchedules(conn, savedId, schedules);
    await record(conn, {
      userId: adminId,
      action: routeId ? 'route.update' : 'route.create',
      entityType: 'route',
      entityId: savedId,
      details: {
        coloniaIds: rows.map((r) => r.coloniaId),
        weekdays: schedules.map((s) => s.weekday),
        pathLengthM,
      },
    });
    return savedId;
  });

  const previousIds = current ? current.colonias.map((c) => c.id) : [];
  await afterRouteChange(id, new Set([...previousIds, ...rows.map((r) => r.coloniaId)]));
  return { route: await routeModel.findAdminById(id), warnings };
}

/** Baja of a route. It must not have a truck assigned. */
export async function deactivate(routeId, adminId) {
  const current = await routeModel.findAdminById(routeId);
  if (!current) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa ruta');
  if (current.assignment) {
    throw new AppError(409, 'CONFLICT', 'Quita la asignación antes de dar de baja la ruta');
  }
  await withTransaction(async (conn) => {
    await routeModel.deactivate(conn, routeId);
    await record(conn, {
      userId: adminId,
      action: 'route.delete',
      entityType: 'route',
      entityId: routeId,
    });
  });
  await afterRouteChange(
    routeId,
    current.colonias.map((c) => c.id),
  );
}
