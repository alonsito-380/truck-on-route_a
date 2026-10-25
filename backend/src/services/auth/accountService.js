import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { PASSWORD_RESET_MAX_ATTEMPTS, PASSWORD_RESET_MINUTES } from '../../config/constants.js';
import { withTransaction } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as passwordResetModel from '../../models/passwordResetModel.js';
import * as sessionModel from '../../models/sessionModel.js';
import * as userModel from '../../models/userModel.js';
import { disconnectSession } from '../../sockets/emitters.js';
import { isDuplicateKey } from '../../utils/sql.js';
import { record } from '../audit/auditService.js';
import { sendMail } from '../mail/mailService.js';
import { passwordResetCode } from '../mail/templates.js';
import { getPrivacyNotice } from '../settings/privacyNotice.js';
import { hashPassword } from './passwordService.js';
import { openSession } from './sessionService.js';

const hashCode = (code) => createHash('sha256').update(code).digest('hex');

const invalidCode = () =>
  new AppError(422, 'BUSINESS_RULE', 'El código no es válido o ya venció. Pide uno nuevo.');

/**
 * Public sign-up (FR-001/002/006): always a citizen, only after accepting the current privacy
 * notice. Returns { user, tokens }.
 */
export async function register({ fullName, phone, email, password, privacyVersion }, session) {
  const notice = await getPrivacyNotice();
  if (privacyVersion !== notice.version) {
    throw new AppError(400, 'VALIDATION_ERROR', 'El aviso de privacidad cambió. Léelo de nuevo.', {
      privacyAccepted: 'Vuelve a leer y aceptar el aviso de privacidad',
    });
  }
  const passwordHash = await hashPassword(password);
  try {
    return await withTransaction(async (conn) => {
      const id = await userModel.insert(
        {
          role: 'citizen',
          fullName,
          phone,
          email,
          passwordHash,
          privacyAcceptedAt: new Date(),
          privacyVersion: notice.version,
        },
        conn,
      );
      await record(conn, {
        userId: id,
        action: 'user.register',
        entityType: 'user',
        entityId: id,
        details: { role: 'citizen', privacyVersion: notice.version },
      });
      const user = await userModel.findById(id, conn);
      const tokens = await openSession(user, session, conn);
      return { user, tokens };
    });
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new AppError(409, 'CONFLICT', 'Ya existe una cuenta con ese correo', {
        email: 'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.',
      });
    }
    throw error;
  }
}

/**
 * Sends a 6-digit code valid for 60 minutes (research.md R11). It never reveals whether the
 * email exists: the caller always answers 202, and the mail goes out in the background.
 */
export async function requestPasswordReset(email) {
  const user = await userModel.findByEmail(email);
  if (!user || user.status !== 'active') return;

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const now = new Date();
  await withTransaction(async (conn) => {
    await passwordResetModel.invalidateForUser(conn, user.id, now);
    await passwordResetModel.create(conn, {
      userId: user.id,
      codeHash: hashCode(code),
      expiresAt: new Date(now.getTime() + PASSWORD_RESET_MINUTES * 60 * 1000),
    });
  });

  const message = passwordResetCode({ fullName: user.fullName, code });
  sendMail({ to: user.email, ...message }).catch((error) =>
    logger.error({ err: { message: error.message }, userId: user.id }, 'reset mail failed'),
  );
}

/**
 * Checks the code (at most 5 attempts), sets the new password and closes every session of the
 * account, so a stolen session cannot survive the reset.
 */
export async function resetPassword({ email, code, newPassword }) {
  const user = await userModel.findByEmail(email);
  if (!user || user.status !== 'active') throw invalidCode();
  const passwordHash = await hashPassword(newPassword);

  const outcome = await withTransaction(async (conn) => {
    const reset = await passwordResetModel.findValid(conn, user.id, {
      maxAttempts: PASSWORD_RESET_MAX_ATTEMPTS,
    });
    if (!reset) return { ok: false };
    const presented = Buffer.from(hashCode(code), 'hex');
    if (!timingSafeEqual(presented, Buffer.from(reset.codeHash, 'hex'))) {
      // The failed attempt must be saved, so this transaction commits and then we answer 422.
      await passwordResetModel.incrementAttempts(conn, reset.id);
      return { ok: false };
    }
    await passwordResetModel.markUsed(conn, reset.id);
    await userModel.updatePasswordHash(user.id, passwordHash, conn);
    const sessionIds = await sessionModel.revokeAllForUser(user.id, conn);
    await record(conn, {
      userId: user.id,
      action: 'password.reset',
      entityType: 'user',
      entityId: user.id,
      details: { revokedSessions: sessionIds.length },
    });
    return { ok: true, sessionIds };
  });

  if (!outcome.ok) throw invalidCode();
  for (const sessionId of outcome.sessionIds) disconnectSession(user.id, sessionId);
}
