// Applies backend/db/migrations/NNN_*.sql in order and records them in schema_migrations.
// Usage: npm run db:migrate [-- --database recoleccion_test]
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import mysql from 'mysql2/promise';
import { sslOptions } from '../src/config/db.js';
import { env } from '../src/config/env.js';

const MIGRATIONS_DIR = path.join(env.BACKEND_ROOT, 'db', 'migrations');
const FILE_PATTERN = /^\d{3}_[a-z0-9_]+\.sql$/;

export async function migrate({ database = env.DB_NAME, log = console.log } = {}) {
  // multipleStatements is enabled only on this dedicated connection.
  const connection = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    // In production DDL runs with the migrator account; app_user has no DDL rights.
    user: env.DB_MIGRATOR_USER ?? env.DB_USER,
    password: env.DB_MIGRATOR_USER ? (env.DB_MIGRATOR_PASSWORD ?? '') : env.DB_PASSWORD,
    database,
    ssl: sslOptions(),
    multipleStatements: true,
    timezone: 'Z',
  });

  try {
    await connection.query("SET time_zone = '+00:00'");
    await connection.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         version VARCHAR(100) NOT NULL PRIMARY KEY,
         applied_at DATETIME(3) NOT NULL,
         checksum CHAR(64) NOT NULL
       )`,
    );

    const [appliedRows] = await connection.query('SELECT version, checksum FROM schema_migrations');
    const applied = new Map(appliedRows.map((row) => [row.version, row.checksum]));
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => FILE_PATTERN.test(f)).sort();

    let count = 0;
    for (const file of files) {
      const sql = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');

      if (applied.has(file)) {
        if (applied.get(file) !== checksum) {
          throw new Error(`La migración ${file} cambió después de aplicarse. Crea una nueva.`);
        }
        continue;
      }

      // MySQL commits DDL implicitly, so the transaction only protects data statements.
      await connection.beginTransaction();
      try {
        await connection.query(sql);
        await connection.execute(
          'INSERT INTO schema_migrations (version, applied_at, checksum) VALUES (?, ?, ?)',
          [file, new Date(), checksum],
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw new Error(`Falló la migración ${file}: ${error.message}`, { cause: error });
      }
      log(`Aplicada ${file}`);
      count += 1;
    }

    log(count === 0 ? 'La base de datos ya está al día.' : `${count} migración(es) aplicada(s).`);
  } finally {
    await connection.end();
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isMain) {
  const { values } = parseArgs({ options: { database: { type: 'string' } } });
  migrate({ database: values.database }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
