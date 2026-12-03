// Gives a real zone to colonias saved without area (e.g. "5 de octubre"): their outline from
// OpenStreetMap, or a 300 m circle. Usage: npm run colonias:repair
import { closePool } from '../src/config/db.js';
import { repairDegenerateZones } from '../src/services/colonias/zoneRepair.js';

try {
  const repaired = await repairDegenerateZones();
  if (repaired.length === 0) console.log('Todas las colonias tienen una zona con área.');
  for (const { name, source } of repaired) console.log(`Zona corregida: ${name} (${source})`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
