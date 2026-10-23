import { execute } from '../../src/config/db.js';
import * as userModel from '../../src/models/userModel.js';
import { hashPassword } from '../../src/services/auth/passwordService.js';
import { openSession } from '../../src/services/auth/sessionService.js';

export const TEST_PASSWORD = 'Clave1234';

let sequence = 0;

export async function createUser({
  role = 'citizen',
  status = 'active',
  email,
  password = TEST_PASSWORD,
  fullName = 'Persona de Prueba',
} = {}) {
  sequence += 1;
  const id = await userModel.insert({
    role,
    fullName,
    phone: '5512345678',
    email: email ?? `usuario${sequence}@test.local`,
    passwordHash: await hashPassword(password),
    privacyAcceptedAt: role === 'citizen' ? new Date() : null,
    privacyVersion: role === 'citizen' ? 'test' : null,
  });
  if (status !== 'active') await execute('UPDATE users SET status = ? WHERE id = ?', [status, id]);
  return userModel.findById(id);
}

/** Opens a session directly (no HTTP) and returns { sessionId, accessToken, refreshToken }. */
export function createSession(user, client = 'mobile') {
  return openSession(user, { client, deviceLabel: 'Pruebas' });
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });
