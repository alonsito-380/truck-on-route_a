// Creates an administrator account (the seed is development-only, so a real installation gets
// its first admin from here).
//
//   npm run create-admin            asks for name, email and password in the terminal
//                                   (the password is not shown and is asked twice)
//   npm run create-admin -- --email ana@example.mx --name "Ana López"
//                                   asks only for what is missing
//
// Without a terminal (deploy/RUNBOOK.md, docker exec) the password is read from ADMIN_PASSWORD.
// The password is never written to a file or printed.
import path from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { closePool, withTransaction } from '../src/config/db.js';
import * as userModel from '../src/models/userModel.js';
import { record } from '../src/services/audit/auditService.js';
import { hashPassword, isValidPassword } from '../src/services/auth/passwordService.js';
import { askHidden, askLine } from './lib/prompt.js';

const PASSWORD_RULES = 'La contraseña necesita 8 a 72 caracteres, una letra y un número.';

export async function createAdmin({ email, name, password }) {
  if (!z.email().safeParse(email).success) throw new Error('Escribe un correo válido.');
  if (!name?.trim()) throw new Error('Escribe el nombre.');
  if (!isValidPassword(password)) throw new Error(PASSWORD_RULES);
  if (await userModel.findByEmail(email)) throw new Error(`Ya existe una cuenta con ${email}.`);

  const passwordHash = await hashPassword(password);
  return withTransaction(async (conn) => {
    const id = await userModel.insert(
      { role: 'admin', fullName: name.trim(), email, passwordHash },
      conn,
    );
    await record(conn, {
      userId: null,
      action: 'user.create',
      entityType: 'user',
      entityId: id,
      details: { role: 'admin', source: 'cli' },
    });
    return id;
  });
}

/** Asks until the value passes `check` (which returns an error message or null). */
async function askUntilValid(ask, check) {
  for (;;) {
    const value = await ask();
    const problem = check(value);
    if (!problem) return value;
    console.error(problem);
  }
}

async function askPassword() {
  for (;;) {
    const password = await askUntilValid(
      () => askHidden('Contraseña (no se muestra): '),
      (value) => (isValidPassword(value) ? null : PASSWORD_RULES),
    );
    if ((await askHidden('Repite la contraseña: ')) === password) return password;
    console.error('Las contraseñas no coinciden. Inténtalo de nuevo.');
  }
}

async function collect(values) {
  const interactive = Boolean(process.stdin.isTTY);
  if (!interactive) {
    if (!values.name || !values.email || !process.env.ADMIN_PASSWORD) {
      throw new Error('Sin terminal interactiva usa --name, --email y la variable ADMIN_PASSWORD.');
    }
    return { name: values.name, email: values.email, password: process.env.ADMIN_PASSWORD };
  }

  console.log('Nueva cuenta de administrador\n');
  const name =
    values.name ??
    (await askUntilValid(
      () => askLine('Nombre completo: '),
      (value) => (value.trim() ? null : 'Escribe el nombre.'),
    ));
  const email =
    values.email ??
    (await askUntilValid(
      () => askLine('Correo: '),
      (value) => (z.email().safeParse(value.trim()).success ? null : 'Escribe un correo válido.'),
    ));
  const password = process.env.ADMIN_PASSWORD || (await askPassword());
  return { name: name.trim(), email: email.trim(), password };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isMain) {
  const { values } = parseArgs({
    options: { email: { type: 'string' }, name: { type: 'string' } },
  });

  collect(values)
    .then(async (input) => {
      const id = await createAdmin(input);
      console.log(`\nAdministrador creado (id ${id}): ${input.email}`);
      console.log('Entra al panel con ese correo y la contraseña que escribiste.');
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(closePool);
}
