import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  connectionLimit: env.DB_POOL_LIMIT,
  timezone: 'Z',
  dateStrings: false,
  decimalNumbers: true,
  waitForConnections: true,
});

// Store and compare every DATETIME in UTC, whatever the server time zone is.
pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

/**
 * Runs a parameterized statement and returns its rows (or the result header). Pass the
 * transaction connection as `conn` to run it inside withTransaction.
 */
export async function execute(sql, params = [], conn = null) {
  const [rows] = await (conn ?? pool).execute(sql, params);
  return rows;
}

/** Runs fn(connection) inside a transaction and always releases the connection. */
export async function withTransaction(fn) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function closePool() {
  await pool.end();
}
