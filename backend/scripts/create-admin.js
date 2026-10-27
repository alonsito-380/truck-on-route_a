// Creates an administrator account on a fresh environment (deploy/RUNBOOK.md §6). The seed is
// demo-only, so production gets its first admin (and the smoke-test account) from here.
// Usage: npm run admin:create -- --email ana@example.mx --name "Ana López"
// The password is read from ADMIN_PASSWORD or generated and printed once.
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { closePool } from '../src/config/db.js';
import * as userModel from '../src/models/userModel.js';
import { hashPassword, isValidPassword } from '../src/services/auth/passwordService.js';

export async function createAdmin({ email, name, password }) {
  if (!z.email().safeParse(email).success) throw new Error('Escribe un correo válido (--email).');
  if (!name?.trim()) throw new Error('Escribe el nombre (--name).');
  if (!isValidPassword(password)) {
    throw new Error('La contraseña necesita 8 a 72 caracteres, una letra y un número.');
  }
  if (await userModel.findByEmail(email)) throw new Error(`Ya existe una cuenta con ${email}.`);

  return userModel.insert({
    role: 'admin',
    fullName: name.trim(),
    email,
    passwordHash: await hashPassword(password),
  });
}

/** 18 random bytes in base64url, plus a digit and a letter so it always passes the rules. */
function generatePassword() {
  return `${randomBytes(18).toString('base64url')}7a`;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isMain) {
  const { values } = parseArgs({
    options: { email: { type: 'string' }, name: { type: 'string' } },
  });
  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD || generatePassword();

  createAdmin({ email: values.email, name: values.name, password })
    .then((id) => {
      console.log(`Administrador creado (id ${id}): ${values.email}`);
      if (generated)
        console.log(`Contraseña: ${password}\nGuárdala ahora; no se vuelve a mostrar.`);
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(closePool);
}
