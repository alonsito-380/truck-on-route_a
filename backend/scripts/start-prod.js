// Production entry point (Railway): applies pending migrations, then starts the server in this
// same process, so node stays PID 1 and receives SIGTERM. It never runs the seed.
import { migrate } from './migrate.js';

await migrate();
await import('../src/server.js');
