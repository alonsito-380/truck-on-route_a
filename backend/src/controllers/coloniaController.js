import { AppError } from '../middlewares/errorHandler.js';
import * as coloniaModel from '../models/coloniaModel.js';
import { getLive } from '../services/colonias/liveSnapshotService.js';
import { weekCalendar } from '../services/schedule/calendarService.js';
import { makePoint } from '../utils/geo.js';
import { searchPlaces } from '../services/geo/placeSearch.js';

export async function search(req, res) {
  return res.json(await coloniaModel.search(req.valid.query.q));
}

/** The citizen's coordinate is only used for this lookup: never stored or logged (FR-021). */
/**
 * The colonia that contains the point (match 'inside') or, if none does, the nearest one
 * within NEAREST_MAX_METERS (match 'nearest'). The coordinate is not stored.
 */
export async function locate(req, res) {
  const { lat, lng } = req.valid.query;
  const point = makePoint(lng, lat);
  const inside = await coloniaModel.locate(point);
  if (inside) return res.json({ colonia: inside, match: 'inside' });
  const near = await coloniaModel.nearest(point);
  return res.json({ colonia: near, match: near ? 'nearest' : null });
}

/** GET /colonias/places?q=: registered colonias (typo tolerant) and real places of the city. */
export async function places(req, res) {
  return res.json(await searchPlaces(req.valid.query.q));
}

/** GET /colonias: every active colonia, to pick one without a location. */
export async function list(_req, res) {
  return res.json(await coloniaModel.listActive());
}

export async function getById(req, res) {
  const colonia = await coloniaModel.findById(req.valid.params.id);
  if (!colonia) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa colonia');
  return res.json(colonia);
}

export async function live(req, res) {
  return res.json(await getLive(req.valid.params.id, req.user));
}

export async function calendar(req, res) {
  const colonia = await coloniaModel.findById(req.valid.params.id);
  if (!colonia) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa colonia');
  return res.json({
    colonia: { id: colonia.id, name: colonia.name },
    days: await weekCalendar(colonia.id),
  });
}
