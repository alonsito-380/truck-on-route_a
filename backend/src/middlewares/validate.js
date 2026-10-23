import { AppError } from './errorHandler.js';

/**
 * Validates req.body / req.query / req.params with zod schemas and replaces them with the
 * parsed values (stored in req.valid, because Express 5 makes req.query read-only).
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const fields = {};
    req.valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (result.success) {
        req.valid[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          const key = issue.path.join('.') || part;
          fields[key] ??= issue.message;
        }
      }
    }
    if (Object.keys(fields).length > 0) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados', fields));
    }
    return next();
  };
}
