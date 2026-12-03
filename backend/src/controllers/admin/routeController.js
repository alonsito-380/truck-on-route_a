import { AppError } from '../../middlewares/errorHandler.js';
import * as routeModel from '../../models/routeModel.js';
import { generatePath as buildPath } from '../../services/routes/pathGenerator.js';
import * as routeService from '../../services/routes/routeService.js';
import { isDuplicateKey } from '../../utils/sql.js';
import { paginate } from './paginate.js';

/** Runs a route write and turns the UNIQUE name error into a field error. */
async function saving(fn) {
  try {
    return await fn();
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new AppError(409, 'CONFLICT', 'Ya existe una ruta con ese nombre', {
        name: 'Ya existe una ruta con ese nombre',
      });
    }
    throw error;
  }
}

export async function list(req, res) {
  return res.json(paginate(await routeModel.list(), req.valid.query));
}

export async function getById(req, res) {
  const route = await routeModel.findAdminById(req.valid.params.id);
  if (!route) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa ruta');
  return res.json(route);
}

export async function create(req, res) {
  const result = await saving(() => routeService.createOrUpdate(null, req.valid.body, req.user.id));
  return res.status(201).json(result);
}

export async function update(req, res) {
  const { id } = req.valid.params;
  return res.json(await saving(() => routeService.createOrUpdate(id, req.valid.body, req.user.id)));
}

export async function deactivate(req, res) {
  await routeService.deactivate(req.valid.params.id, req.user.id);
  return res.status(204).end();
}

/** Preview of a path along the streets through the chosen colonias; nothing is saved. */
export async function generatePath(req, res) {
  return res.json(await buildPath(req.valid.body.coloniaIds));
}
