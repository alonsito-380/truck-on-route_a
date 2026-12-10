import * as addressModel from '../models/addressModel.js';
import * as pushTokenModel from '../models/pushTokenModel.js';
import * as sessionModel from '../models/sessionModel.js';
import * as userModel from '../models/userModel.js';
import { AppError } from '../middlewares/errorHandler.js';
import { deleteAccount } from '../services/account/accountDeletionService.js';
import { exportUserData } from '../services/account/dataExportService.js';
import { getPrivacyNotice } from '../services/settings/privacyNotice.js';
import * as profileService from '../services/account/profileService.js';
import { toPublicUser } from '../services/users/publicUser.js';
import { disconnectSession } from '../sockets/emitters.js';

async function currentUser(userId) {
  const user = await userModel.findById(userId);
  if (!user) throw new AppError(404, 'NOT_FOUND', 'No encontramos tu cuenta');
  const address = user.role === 'citizen' ? await addressModel.findByUser(user.id) : null;
  return toPublicUser(user, address);
}

export async function getMe(req, res) {
  return res.json(await currentUser(req.user.id));
}

export async function updateProfile(req, res) {
  await profileService.updateProfile(req.user.id, req.valid.body);
  return res.json(await currentUser(req.user.id));
}

export async function updatePreferences(req, res) {
  await userModel.updateFields(req.user.id, req.valid.body);
  return res.json(await currentUser(req.user.id));
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  await profileService.changePassword(req.user.id, currentPassword, newPassword);
  return res.status(204).end();
}

export async function putPhoto(req, res) {
  return res.json({ photoUrl: await profileService.setPhoto(req.user.id, req.file.buffer) });
}

export async function getPhoto(req, res) {
  const photo = await profileService.readPhoto(req.user.id);
  res.set('Cache-Control', 'private, no-cache');
  return res.type('image/webp').send(photo);
}

export async function putAddress(req, res) {
  return res.json({ address: await profileService.setAddress(req.user.id, req.valid.body) });
}

/** PUT /me/colonia: the citizen picks their colonia without writing an address. */
export async function putColonia(req, res) {
  return res.json({
    address: await profileService.setColonia(req.user.id, req.valid.body.coloniaId),
  });
}

export async function listSessions(req, res) {
  const sessions = await sessionModel.listForUser(req.user.id);
  return res.json(
    sessions.map((session) => ({
      id: session.id,
      client: session.client,
      deviceLabel: session.deviceLabel,
      createdAt: session.createdAt,
      lastUsedAt: session.lastUsedAt,
      current: session.id === req.user.sessionId,
    })),
  );
}

/** FR-037: closes one of the user's sessions, here or on another device. */
export async function closeSession(req, res) {
  const { id } = req.valid.params;
  if (!(await sessionModel.revokeForUser(req.user.id, id))) {
    throw new AppError(404, 'NOT_FOUND', 'Esa sesión ya no está abierta');
  }
  disconnectSession(req.user.id, id);
  return res.status(204).end();
}

/** Ties the phone's Expo push token to the current session (PUSH_DRIVER=expo). */
export async function registerPushToken(req, res) {
  await pushTokenModel.upsert(req.user.id, req.user.sessionId, req.valid.body.expoPushToken);
  return res.status(204).end();
}

export async function deleteMe(req, res) {
  await deleteAccount(req.user.id, req.valid.body.password);
  return res.status(204).end();
}

/** GET /me/export: a copy of the user's personal data (derecho de acceso y portabilidad). */
export async function exportData(req, res) {
  res.set('Cache-Control', 'no-store');
  return res.json(await exportUserData(req.user.id));
}

/** PUT /me/privacy: records that the user accepted the current privacy notice version. */
export async function acceptPrivacy(req, res) {
  const notice = await getPrivacyNotice();
  if (req.valid.body.version !== notice.version) {
    throw new AppError(409, 'PRIVACY_VERSION_CHANGED', 'El aviso cambió; léelo de nuevo', {
      version: 'No es la versión vigente',
    });
  }
  await userModel.setPrivacyAcceptance(req.user.id, notice.version, new Date());
  return res.json(await currentUser(req.user.id));
}
