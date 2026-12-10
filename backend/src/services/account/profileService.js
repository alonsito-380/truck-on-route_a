import sharp from 'sharp';
import { withTransaction } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as addressModel from '../../models/addressModel.js';
import * as coloniaModel from '../../models/coloniaModel.js';
import * as userModel from '../../models/userModel.js';
import { isDuplicateKey } from '../../utils/sql.js';
import { record } from '../audit/auditService.js';
import { hashPassword, verifyPassword } from '../auth/passwordService.js';
import { photoStorage } from '../photoStorage/index.js';

const PHOTO_SIZE_PX = 512;

/** PATCH /me: name, phone and email (FR-035). */
export async function updateProfile(userId, fields) {
  try {
    await userModel.updateFields(userId, fields);
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new AppError(409, 'CONFLICT', 'Ya existe una cuenta con ese correo', {
        email: 'Ya existe una cuenta con ese correo',
      });
    }
    throw error;
  }
}

/** Requires the current password (FR-035) and audits the change in the same transaction. */
export async function changePassword(userId, currentPassword, newPassword) {
  const user = await userModel.findById(userId);
  if (!(await verifyPassword(currentPassword, user?.passwordHash))) {
    throw new AppError(422, 'BUSINESS_RULE', 'La contraseña actual no es correcta', {
      currentPassword: 'La contraseña actual no es correcta',
    });
  }
  const passwordHash = await hashPassword(newPassword);
  await withTransaction(async (conn) => {
    await userModel.updatePasswordHash(userId, passwordHash, conn);
    await record(conn, { userId, action: 'password.change', entityType: 'user', entityId: userId });
  });
}

/**
 * Re-encodes the upload as a 512 px WebP (which also drops EXIF data such as GPS), saves it and
 * removes the previous photo. Returns the photo URL.
 */
export async function setPhoto(userId, buffer) {
  let webp;
  try {
    webp = await sharp(buffer)
      .rotate()
      .resize(PHOTO_SIZE_PX, PHOTO_SIZE_PX, { fit: 'cover' })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'No pudimos leer la imagen. Elige otra foto.', {
      photo: 'La imagen no es válida',
    });
  }
  const user = await userModel.findById(userId);
  let photoPath;
  try {
    photoPath = await photoStorage.save(userId, webp);
  } catch (error) {
    // E.g. a read-only or missing uploads folder (STORAGE_DRIVER=disk): say so in the log.
    logger.error(
      { err: { message: error.message, code: error.code }, userId },
      'photo save failed',
    );
    throw new AppError(
      503,
      'STORAGE_UNAVAILABLE',
      'No pudimos guardar la foto. Intenta más tarde.',
      {
        photo: 'No pudimos guardar la foto en el servidor. Intenta más tarde.',
      },
    );
  }
  await userModel.updatePhotoPath(userId, photoPath);
  if (user?.photoPath) {
    await photoStorage.remove(user.photoPath).catch((error) => {
      logger.warn({ err: { message: error.message }, userId }, 'could not remove old photo');
    });
  }
  return '/api/v1/me/photo';
}

export async function readPhoto(userId) {
  const user = await userModel.findById(userId);
  const photo = user?.photoPath ? await photoStorage.read(user.photoPath) : null;
  if (!photo) throw new AppError(404, 'NOT_FOUND', 'Aún no tienes foto');
  return photo;
}

/**
 * Saves the home address (FR-034). Without coloniaId, the colonia is the one whose zone holds
 * the point, or null when none does.
 */
export async function setAddress(userId, { addressText, location, coloniaId }) {
  let colonia;
  if (coloniaId) {
    colonia = await coloniaModel.findById(coloniaId);
    if (!colonia) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa colonia');
  } else {
    colonia = await coloniaModel.locate(location);
  }
  await addressModel.upsert(userId, { addressText, location, coloniaId: colonia?.id ?? null });
  return addressModel.findByUser(userId);
}

/**
 * "Mi colonia" with one tap: saves only the chosen colonia as the home, with the colonia's
 * name and center as the address (never the citizen's own position).
 */
export async function setColonia(userId, coloniaId) {
  const colonia = await coloniaModel.findById(coloniaId);
  if (!colonia) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa colonia');
  await addressModel.upsert(userId, {
    addressText: `Colonia ${colonia.name}`,
    location: colonia.centroid,
    coloniaId: colonia.id,
  });
  return addressModel.findByUser(userId);
}
