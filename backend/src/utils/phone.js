import { z } from 'zod';

/**
 * Mexican phone: 10 digits ("55 1234 5678") or E.164 ("+52 55 1234 5678"). Spaces, dashes and
 * parentheses are ignored, and 10-digit numbers are stored as +52XXXXXXXXXX.
 */
export const phoneSchema = z
  .string({ error: 'Escribe tu teléfono' })
  .trim()
  .transform((value) => value.replace(/[\s()-]/g, ''))
  .refine((value) => /^\d{10}$/.test(value) || /^\+\d{11,15}$/.test(value), {
    error: 'Escribe un teléfono de 10 dígitos',
  })
  .transform((value) => (value.startsWith('+') ? value : `+52${value}`));
