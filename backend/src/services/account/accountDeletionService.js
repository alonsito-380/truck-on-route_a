import { withTransaction } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as addressModel from '../../models/addressModel.js';
import * as notificationLogModel from '../../models/notificationLogModel.js';
import * as passwordResetModel from '../../models/passwordResetModel.js';
import * as pushTokenModel from '../../models/pushTokenModel.js';
import * as sessionModel from '../../models/sessionModel.js';
import * as userModel from '../../models/userModel.js';
import { disconnectSession } from '../../sockets/emitters.js';
import { record } from '../audit/auditService.js';
import { verifyPassword } from '../auth/passwordService.js';
import { photoStorage } from '../photoStorage/index.js';

/**
 * FR-056: deletes the citizen's personal data in one transaction. The user row stays anonymous,
 * notices sent stay without a user and audit logs stay as they are (they hold no personal data).
 * The photo file is removed after the commit, so a rollback never loses it.
 */
export async function deleteAccount(userId, password) {
  const user = await userModel.findById(userId);
  if (!user || user.status !== 'active') {
    throw new AppError(404, 'NOT_FOUND', 'No encontramos tu cuenta');
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw new AppError(422, 'BUSINESS_RULE', 'La contraseña no es correcta', {
      password: 'La contraseña no es correcta',
    });
  }

  const openSessions = await withTransaction(async (conn) => {
    await addressModel.deleteByUser(conn, userId);
    await pushTokenModel.deleteByUser(conn, userId);
    await passwordResetModel.deleteForUser(conn, userId);
    await notificationLogModel.anonymizeUser(conn, userId);
    const sessionIds = await sessionModel.deleteAllForUser(conn, userId);
    await userModel.anonymize(conn, userId);
    await record(conn, {
      userId,
      action: 'account.delete',
      entityType: 'user',
      entityId: userId,
      details: { role: user.role },
    });
    return sessionIds;
  });

  for (const sessionId of openSessions) disconnectSession(userId, sessionId);
  if (user.photoPath) {
    await photoStorage.remove(user.photoPath).catch((error) => {
      logger.warn({ err: { message: error.message }, userId }, 'could not remove deleted photo');
    });
  }
}
