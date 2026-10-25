import { AppError } from '../middlewares/errorHandler.js';
import * as coloniaModel from '../models/coloniaModel.js';
import { getLive } from '../services/colonias/liveSnapshotService.js';
import { weekCalendar } from '../services/schedule/calendarService.js';
import { makePoint } from '../utils/geo.js';

export async function search(req, res) {
  return res.json(await coloniaModel.search(req.valid.query.q));
}

/** The citizen's coordinate is only used for this lookup: never stored or logged (FR-021). */
export async function locate(req, res) {
  const { lat, lng } = req.valid.query;
  return res.json({ colonia: await coloniaModel.locate(makePoint(lng, lat)) });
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
