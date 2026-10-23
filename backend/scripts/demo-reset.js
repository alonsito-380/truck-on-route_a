// Clears today's tracking data of the demo truck so the presentation can be repeated.
// Usage: npm run demo:reset [-- --truck R-01]
import { parseArgs } from 'node:util';
import { closePool, withTransaction } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import * as demoSeedModel from '../src/models/demoSeedModel.js';
import * as truckModel from '../src/models/truckModel.js';
import { localDateTimeToUtc, serviceDate } from '../src/utils/time.js';

async function main() {
  if (env.NODE_ENV === 'production') {
    throw new Error('demo:reset no se puede ejecutar en producción.');
  }
  const { values } = parseArgs({ options: { truck: { type: 'string', default: 'R-01' } } });
  const truck = await truckModel.findByEconomicNumber(values.truck);
  if (!truck) throw new Error(`No existe el camión ${values.truck}.`);

  const today = serviceDate();
  const startOfDay = localDateTimeToUtc(today, '00:00');
  await withTransaction((conn) =>
    demoSeedModel.resetTruckDay(conn, { truckId: truck.id, serviceDate: today, since: startOfDay }),
  );
  console.log(`Listo: se borró el recorrido de hoy (${today}) de ${truck.economicNumber}.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(closePool);
