import http from 'node:http';
import { app } from './app.js';
import { closePool } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { startJobs, stopJobs } from './jobs/index.js';
import { normalizeNames } from './models/coloniaModel.js';
import { initSockets } from './sockets/index.js';
import './features.js';

const server = http.createServer(app);
const io = initSockets(server);

server.listen(env.PORT, () => {
  logger.info(`API y Socket.IO escuchando en http://localhost:${env.PORT}`);
  startJobs();
  // One-time fix of colonias saved before names were capitalized ("santa catarina").
  normalizeNames()
    .then((changed) => changed && logger.info({ changed }, 'nombres de colonias normalizados'))
    .catch((error) => logger.warn({ err: error }, 'no se pudieron normalizar los nombres'));
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');
  await new Promise((resolve) => io.close(() => resolve()));
  await stopJobs();
  await new Promise((resolve) => server.close(() => resolve()));
  await closePool();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
