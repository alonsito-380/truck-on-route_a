import { logger } from '../config/logger.js';

/** Expected error with an HTTP status, a stable code and a Spanish message for the user. */
export class AppError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function notFound(_req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', 'No encontramos lo que buscas'));
}

// Express recognizes error handlers by their four parameters.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, _next) {
  if (error instanceof AppError) {
    const body = { code: error.code, message: error.message };
    if (error.fields) body.fields = error.fields;
    return res.status(error.status).json({ error: body });
  }

  if (error.type === 'entity.parse.failed') {
    return res
      .status(400)
      .json({ error: { code: 'VALIDATION_ERROR', message: 'El cuerpo no es JSON válido' } });
  }

  if (error.type === 'entity.too.large') {
    return res
      .status(413)
      .json({ error: { code: 'VALIDATION_ERROR', message: 'La petición es demasiado grande' } });
  }

  logger.error({ err: { message: error.message, stack: error.stack }, path: req.path }, 'error');
  return res
    .status(500)
    .json({ error: { code: 'INTERNAL', message: 'Ocurrió un error. Intenta de nuevo.' } });
}
