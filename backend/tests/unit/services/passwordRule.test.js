import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isValidPassword, passwordSchema } from '../../../src/services/auth/passwordService.js';
import { PASSWORD_MESSAGES, passwordError } from '../../../src/services/auth/passwordRule.js';

const fromRepo = (path) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));

const VALID = [
  '12345678A', // upper-case letter (the reported case)
  '12345678a',
  'ABCDEFG1',
  'Contraseña1',
  'ÑANDÚ2026',
  'árbol123',
  'ÉXITO999',
  'pingüino7',
];

describe('password rule', () => {
  it.each(VALID)('accepts %s in isValidPassword and the Zod schema', (password) => {
    expect(passwordError(password)).toBeNull();
    expect(isValidPassword(password)).toBe(true);
    expect(passwordSchema.safeParse(password).success).toBe(true);
  });

  it.each([
    ['1234567', PASSWORD_MESSAGES.min],
    [`a1${'x'.repeat(71)}`, PASSWORD_MESSAGES.max],
    ['12345678', PASSWORD_MESSAGES.letter],
    ['12345678!', PASSWORD_MESSAGES.letter],
    ['ABCDEFGH', PASSWORD_MESSAGES.digit],
    ['ñáéíóúüÑ', PASSWORD_MESSAGES.digit],
  ])('rejects %s', (password, message) => {
    expect(passwordError(password)).toBe(message);
    expect(isValidPassword(password)).toBe(false);
    const result = passwordSchema.safeParse(password);
    expect(result.error.issues[0].message).toBe(message);
  });

  it('does not count symbols such as × or ÷ as letters', () => {
    expect(passwordError('12345678×÷')).toBe(PASSWORD_MESSAGES.letter);
  });

  it('is the same file in the API, the app and the panel', () => {
    const api = readFileSync(fromRepo('backend/src/services/auth/passwordRule.js'), 'utf8');
    expect(readFileSync(fromRepo('mobile/services/passwordRule.js'), 'utf8')).toBe(api);
    expect(readFileSync(fromRepo('admin-web/src/utils/passwordRule.js'), 'utf8')).toBe(api);
  });
});
