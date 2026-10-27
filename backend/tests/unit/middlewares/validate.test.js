import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validate } from '../../../src/middlewares/validate.js';

function run(middleware, req) {
  return new Promise((resolve) => middleware(req, {}, (error) => resolve(error)));
}

const body = z
  .object({ name: z.string().min(1, 'Escribe el nombre').optional() })
  .refine((b) => Object.keys(b).length > 0, 'No hay cambios que guardar');

describe('validate', () => {
  it('reports field errors under fields', async () => {
    const error = await run(validate({ body }), { body: { name: '' } });
    expect(error.status).toBe(400);
    expect(error.fields).toEqual({ name: 'Escribe el nombre' });
  });

  // Forms show error.message only when there are no fields; a rule about the whole body
  // ("No hay cambios que guardar") used to land in fields.body and was never shown.
  it('turns a rule about the whole body into the error message, without fields', async () => {
    const error = await run(validate({ body }), { body: {} });
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('No hay cambios que guardar');
    expect(error.fields).toBeUndefined();
  });

  it('keeps a malformed body as a field error', async () => {
    const error = await run(validate({ body }), { body: 'texto' });
    expect(error.fields).toHaveProperty('body');
  });

  it('passes valid input on in req.valid', async () => {
    const req = { body: { name: 'Centro' } };
    expect(await run(validate({ body }), req)).toBeUndefined();
    expect(req.valid.body).toEqual({ name: 'Centro' });
  });
});
