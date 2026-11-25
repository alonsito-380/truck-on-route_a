// Development only: clears today's tracking data of the demo truck so a rehearsal can be
// repeated. Refuses to run on a database with real accounts (scripts/lib/devGuard.js).
// Usage: npm run demo:reset [-- --truck R-01]
import { parseArgs } from 'node:util';
import { closePool, withTransaction } from '../src/config/db.js';
import * as demoSeedModel from '../src/models/demoSeedModel.js';
import * as truckModel from '../src/models/truckModel.js';
import { localDateTimeToUtc, serviceDate } from '../src/utils/time.js';
import { assertDevDatabase } from './lib/devGuard.js';

async function main() {
  const { values } = parseArgs({
    options: {
      truck: { type: 'string', default: 'R-01' },
      'allow-real-data': { type: 'boolean', default: false },
    },
  });
  await assertDevDatabase('npm run demo:reset', { allowRealData: values['allow-real-data'] });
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
