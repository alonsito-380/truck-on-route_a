import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

/**
 * Per-minute limiter that answers with the API error format. Disabled in tests so suites can
 * log in many times; the limiter itself is express-rate-limit's.
 */
export function perMinute(limit, { keyGenerator } = {}) {
  return rateLimit({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, _res, next) =>
      next(new AppError(429, 'RATE_LIMITED', 'Demasiados intentos. Espera un minuto.')),
  });
}
