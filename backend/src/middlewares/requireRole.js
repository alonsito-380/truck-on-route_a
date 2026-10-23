import { AppError } from './errorHandler.js';

/** Must run after authenticate. Lists the roles allowed explicitly (constitución §2). */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'No tienes permiso para hacer esto'));
    }
    return next();
  };
}
