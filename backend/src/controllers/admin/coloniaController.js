import { withTransaction } from '../../config/db.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as coloniaModel from '../../models/coloniaModel.js';
import { record } from '../../services/audit/auditService.js';
import { lookupColonia } from '../../services/geo/nominatim.js';
import { isDegenerateZone, polygonCentroid } from '../../utils/geo.js';
import { isDuplicateKey } from '../../utils/sql.js';

const duplicateName = () =>
  new AppError(409, 'CONFLICT', 'Ya existe una colonia con ese nombre', {
    name: 'Ya existe una colonia con ese nombre',
  });

async function assertValidZone(zone) {
  if (isDegenerateZone(zone)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'La zona es demasiado pequeña', {
      zone: 'La zona no tiene área: búscala por nombre o dibújala de nuevo',
    });
  }
  if (!(await coloniaModel.isValidZone(zone))) {
    throw new AppError(400, 'VALIDATION_ERROR', 'La zona no es válida', {
      zone: 'La zona no puede cruzarse consigo misma',
    });
  }
}

async function findOrFail(id) {
  const colonia = await coloniaModel.findById(id);
  if (!colonia) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa colonia');
  return colonia;
}

export async function list(req, res) {
  return res.json(await coloniaModel.listAdmin(req.valid.query));
}

/**
 * Zones OpenStreetMap suggests for a colonia name: its outline, or a circle of radiusM around
 * its point. Several results let the admin choose; none lets them click the center on the map.
 */
export async function lookup(req, res) {
  const { name, radiusM } = req.valid.query;
  return res.json({ results: await lookupColonia(name, radiusM) });
}

export async function create(req, res) {
  const { name, zone } = req.valid.body;
  await assertValidZone(zone);
  let id;
  try {
    id = await withTransaction(async (conn) => {
      const coloniaId = await coloniaModel.insert(conn, {
        name,
        zone,
        centroid: polygonCentroid(zone),
      });
      await record(conn, {
        userId: req.user.id,
        action: 'colonia.create',
        entityType: 'colonia',
        entityId: coloniaId,
        details: { name },
      });
      return coloniaId;
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw duplicateName();
    throw error;
  }
  return res.status(201).json(await coloniaModel.findById(id));
}

/**
 * A new zone does not recompute the routes that use the colonia: the admin saves those routes
 * again so their entry and exit points are measured on the new zone.
 */
export async function update(req, res) {
  const { id } = req.valid.params;
  await findOrFail(id);
  const { name, zone } = req.valid.body;
  if (zone) await assertValidZone(zone);
  try {
    await withTransaction(async (conn) => {
      await coloniaModel.update(conn, id, {
        name,
        zone,
        centroid: zone ? polygonCentroid(zone) : undefined,
      });
      await record(conn, {
        userId: req.user.id,
        action: 'colonia.update',
        entityType: 'colonia',
        entityId: id,
        details: { fields: Object.keys(req.valid.body) },
      });
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw duplicateName();
    throw error;
  }
  return res.json(await coloniaModel.findById(id));
}

/** A colonia that is part of an active route cannot be removed. */
export async function deactivate(req, res) {
  const { id } = req.valid.params;
  await findOrFail(id);
  const routes = await coloniaModel.listActiveRoutes(id);
  if (routes.length > 0) {
    throw new AppError(
      409,
      'CONFLICT',
      `Quita la colonia de estas rutas primero: ${routes.map((r) => r.name).join(', ')}`,
    );
  }
  await withTransaction(async (conn) => {
    await coloniaModel.deactivate(conn, id);
    await record(conn, {
      userId: req.user.id,
      action: 'colonia.delete',
      entityType: 'colonia',
      entityId: id,
    });
  });
  return res.status(204).end();
}
