import * as addressModel from '../models/addressModel.js';
import * as userModel from '../models/userModel.js';
import { AppError } from '../middlewares/errorHandler.js';
import { toPublicUser } from '../services/users/publicUser.js';

export async function getMe(req, res) {
  const user = await userModel.findById(req.user.id);
  if (!user) throw new AppError(404, 'NOT_FOUND', 'No encontramos tu cuenta');
  const address = user.role === 'citizen' ? await addressModel.findByUser(user.id) : null;
  return res.json(toPublicUser(user, address));
}

export async function updatePreferences(req, res) {
  await userModel.updateFields(req.user.id, req.valid.body);
  const user = await userModel.findById(req.user.id);
  const address = user.role === 'citizen' ? await addressModel.findByUser(user.id) : null;
  return res.json(toPublicUser(user, address));
}
