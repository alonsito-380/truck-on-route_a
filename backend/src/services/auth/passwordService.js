import bcrypt from 'bcrypt';
import { z } from 'zod';
import { BCRYPT_ROUNDS } from '../../config/constants.js';
import {
  PASSWORD_DIGIT,
  PASSWORD_LETTER,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MESSAGES,
  PASSWORD_MIN_LENGTH,
} from './passwordRule.js';

export const passwordSchema = z
  .string({ error: PASSWORD_MESSAGES.required })
  .min(PASSWORD_MIN_LENGTH, PASSWORD_MESSAGES.min)
  .max(PASSWORD_MAX_LENGTH, PASSWORD_MESSAGES.max)
  .regex(PASSWORD_LETTER, PASSWORD_MESSAGES.letter)
  .regex(PASSWORD_DIGIT, PASSWORD_MESSAGES.digit);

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
