import bcrypt from 'bcrypt';
import { z } from 'zod';
import { BCRYPT_ROUNDS } from '../../config/constants.js';

export const passwordSchema = z
  .string({ error: 'Escribe una contraseña' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72, 'La contraseña no puede tener más de 72 caracteres')
  .regex(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/, 'La contraseña debe tener al menos una letra')
  .regex(/\d/, 'La contraseña debe tener al menos un número');

export function isValidPassword(password) {
  return passwordSchema.safeParse(password).success;
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password, hash) {
  if (!hash) return Promise.resolve(false);
  return bcrypt.compare(password, hash);
}
