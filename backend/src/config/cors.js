import { AppError } from '../middlewares/errorHandler.js';
import { env } from './env.js';

// Private LAN ranges, so the app in Expo Go (or Expo web) can reach the API in development.
const LAN_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

// The panel's origin (ADMIN_WEB_ORIGIN) plus CORS_ORIGINS, e.g. the panel's Railway domain.
const ALLOWED_ORIGINS = new Set(
  [env.ADMIN_WEB_ORIGIN, ...env.CORS_ORIGINS].filter(Boolean).map((o) => o.replace(/\/+$/, '')),
);

export function isAllowedOrigin(origin) {
  return (
    !origin ||
    ALLOWED_ORIGINS.has(origin) ||
    (env.NODE_ENV !== 'production' && LAN_ORIGIN.test(origin))
  );
}

/** Shared by Express (cors) and Socket.IO. Requests without Origin (native apps) are allowed. */
export const corsOptions = {
  credentials: true,
  origin(origin, callback) {
    callback(null, isAllowedOrigin(origin));
  },
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CORS only hides responses; this rejects writes sent by a browser from another origin. It
 * matters when COOKIE_SAMESITE=none lets the browser attach the session cookies cross-site.
 */
export function rejectForeignOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method) || isAllowedOrigin(req.headers.origin)) return next();
  return next(new AppError(403, 'FORBIDDEN', 'Origen no permitido'));
}
