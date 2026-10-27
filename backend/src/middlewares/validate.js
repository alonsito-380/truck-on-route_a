import { AppError } from './errorHandler.js';

/**
 * Validates req.body / req.query / req.params with zod schemas and replaces them with the
 * parsed values (stored in req.valid, because Express 5 makes req.query read-only).
 * A rule about the whole object (a refine such as "No hay cambios que guardar") becomes the
 * error message, because clients show the message only when there are no field errors.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const fields = {};
    let general = null;
    req.valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (result.success) {
        req.valid[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          if (issue.path.length === 0 && issue.code === 'custom') {
            general ??= issue.message;
            continue;
          }
          const key = issue.path.join('.') || part;
          fields[key] ??= issue.message;
        }
      }
    }
    if (Object.keys(fields).length > 0) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados', fields));
    }
    if (general) return next(new AppError(400, 'VALIDATION_ERROR', general));
    return next();
  };
}
