import * as sessionModel from '../models/sessionModel.js';
import { verifyAccess } from '../services/auth/tokenService.js';
import { AppError } from './errorHandler.js';

function readToken(req) {
  const header = req.get('authorization');
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length).trim();
  return req.cookies?.access_token ?? null;
}

/**
 * Accepts a Bearer token (mobile) or the access_token cookie (web). The session must still be
 * open, so closing it remotely or disabling the account takes effect immediately.
 */
export async function authenticate(req, _res, next) {
  try {
    const token = readToken(req);
    const payload = token ? verifyAccess(token) : null;
    const session = payload ? await sessionModel.findActiveById(payload.sid) : null;
    if (!session || session.userId !== payload.sub) {
      return next(
        new AppError(401, 'UNAUTHENTICATED', 'Tu sesión terminó. Inicia sesión de nuevo.'),
      );
    }
    req.user = { id: session.userId, role: session.userRole, sessionId: session.id };
    return next();
  } catch (error) {
    return next(error);
  }
}
