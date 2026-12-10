// Production entry point (Railway): applies pending migrations, then starts the server in this
// same process, so node stays PID 1 and receives SIGTERM. It never runs the seed.
import { migrate } from './migrate.js';

// Logs "Aplicada NNN_….sql" or "La base de datos ya está al día." in the deploy logs.
console.log('Aplicando migraciones pendientes…');
await migrate();
await import('../src/server.js');

// Colonias saved without area (e.g. "5 de octubre") get a real zone; it runs in the background
// and only touches broken zones, so a slow OpenStreetMap never delays the start.
const { repairDegenerateZones } = await import('../src/services/colonias/zoneRepair.js');
repairDegenerateZones().catch((error) => console.error(`Reparación de zonas: ${error.message}`));
