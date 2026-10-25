import * as addressModel from '../models/addressModel.js';
import * as pushTokenModel from '../models/pushTokenModel.js';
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

/** Ties the phone's Expo push token to the current session (PUSH_DRIVER=expo). */
export async function registerPushToken(req, res) {
  await pushTokenModel.upsert(req.user.id, req.user.sessionId, req.valid.body.expoPushToken);
  return res.status(204).end();
}
