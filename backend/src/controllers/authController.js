import { env } from '../config/env.js';
import * as addressModel from '../models/addressModel.js';
import * as sessionModel from '../models/sessionModel.js';
import * as userModel from '../models/userModel.js';
import { AppError } from '../middlewares/errorHandler.js';
import * as accountService from '../services/auth/accountService.js';
import { verifyPassword } from '../services/auth/passwordService.js';
import { openSession, refreshSession } from '../services/auth/sessionService.js';
import { toPublicUser } from '../services/users/publicUser.js';
import { disconnectSession } from '../sockets/emitters.js';

const ACCESS_COOKIE_MS = 15 * 60 * 1000;
// Browsers cap cookie lifetime at 400 days; every refresh renews it (FR-005).
const REFRESH_COOKIE_MS = 400 * 24 * 60 * 60 * 1000;
const REFRESH_COOKIE_PATH = '/api/v1/auth';

// `secure` is always on: browsers accept it on http://localhost and the panel uses Vite's proxy.
// SameSite is 'strict' unless COOKIE_SAMESITE says otherwise (panel and API on different sites).
const cookieOptions = (maxAge, path = '/') => ({
  httpOnly: true,
  secure: true,
  sameSite: env.COOKIE_SAMESITE,
  maxAge,
  path,
});

function setAuthCookies(res, { accessToken, refreshToken }) {
  res.cookie('access_token', accessToken, cookieOptions(ACCESS_COOKIE_MS));
  res.cookie('refresh_token', refreshToken, cookieOptions(REFRESH_COOKIE_MS, REFRESH_COOKIE_PATH));
}

function clearAuthCookies(res) {
  res.clearCookie('access_token', cookieOptions(0));
  res.clearCookie('refresh_token', cookieOptions(0, REFRESH_COOKIE_PATH));
}

const invalidCredentials = () =>
  new AppError(401, 'UNAUTHENTICATED', 'Correo o contraseña incorrectos');

export async function login(req, res) {
  const { email, password, client, deviceLabel } = req.valid.body;
  const user = await userModel.findByEmail(email);
  const passwordOk = await verifyPassword(password, user?.passwordHash);
  if (!user || !passwordOk || user.status !== 'active') throw invalidCredentials();
  if (client === 'web' && user.role !== 'admin') {
    throw new AppError(403, 'FORBIDDEN', 'El panel web es solo para administradores');
  }

  const tokens = await openSession(user, { client, deviceLabel });
  if (client === 'web') {
    setAuthCookies(res, tokens);
    return res.json({ user: toPublicUser(user) });
  }
  // Same profile as GET /me: the app keeps this user, and the map needs the citizen's home.
  const address = user.role === 'citizen' ? await addressModel.findByUser(user.id) : null;
  return res.json({
    user: toPublicUser(user, address),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  });
}

export async function refresh(req, res) {
  const token = req.valid.body.refreshToken ?? req.cookies?.refresh_token;
  const result = token ? await refreshSession(token) : null;
  if (!result) {
    clearAuthCookies(res);
    throw new AppError(401, 'UNAUTHENTICATED', 'Tu sesión terminó. Inicia sesión de nuevo.');
  }
  if (result.session.client === 'web') {
    setAuthCookies(res, result);
    return res.json({ ok: true });
  }
  return res.json({ accessToken: result.accessToken, refreshToken: result.refreshToken });
}

export async function logout(req, res) {
  await sessionModel.revoke(req.user.sessionId);
  disconnectSession(req.user.id, req.user.sessionId);
  clearAuthCookies(res);
  return res.status(204).end();
}

/** Citizens sign up only in the app, so the tokens go in the body (the panel is admin-only). */
export async function register(req, res) {
  const { deviceLabel, ...data } = req.valid.body;
  const { user, tokens } = await accountService.register(data, { client: 'mobile', deviceLabel });
  return res.status(201).json({
    user: toPublicUser(user, null),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  });
}

/** Always 202, whether or not the email has an account. */
export async function forgotPassword(req, res) {
  await accountService.requestPasswordReset(req.valid.body.email);
  return res.status(202).json({ ok: true });
}

export async function resetPassword(req, res) {
  await accountService.resetPassword(req.valid.body);
  return res.status(204).end();
}
