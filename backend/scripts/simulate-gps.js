// Development only. GPS simulator: drives a truck along its route by sending positions to the
// real endpoint. Refuses to run on a database with real accounts (scripts/lib/devGuard.js).
// Usage: npm run simulate -- --truck R-01 [--speed 20] [--interval 5] [--loop] [--bad-key] ...
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { closePool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import * as assignmentModel from '../src/models/assignmentModel.js';
import * as gpsDeviceModel from '../src/models/gpsDeviceModel.js';
import * as routeModel from '../src/models/routeModel.js';
import * as truckModel from '../src/models/truckModel.js';
import { assertDevDatabase } from './lib/devGuard.js';
import { createRoutePlayer } from './simulator/routePlayer.js';

const MIN_INTERVAL_S = 5; // the endpoint accepts 12 requests per minute per device

const { values: args } = parseArgs({
  options: {
    truck: { type: 'string', default: 'R-01' },
    route: { type: 'string' },
    speed: { type: 'string', default: '20' },
    interval: { type: 'string', default: '5' },
    'stop-every': { type: 'string', default: '300' },
    'stop-seconds': { type: 'string', default: '20' },
    'start-at': { type: 'string', default: '0' },
    'pause-at': { type: 'string' },
    'pause-seconds': { type: 'string', default: '400' },
    loop: { type: 'boolean', default: false },
    key: { type: 'string' },
    'bad-key': { type: 'boolean', default: false },
    'api-url': { type: 'string', default: `http://localhost:${env.PORT}` },
    'allow-real-data': { type: 'boolean', default: false },
  },
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let stopping = false;
process.on('SIGINT', () => {
  stopping = true;
});

function coloniaAt(route, progressM) {
  const colonia = route.colonias.find(
    (c) => progressM >= c.entryProgressM && progressM <= c.exitProgressM,
  );
  return colonia ? colonia.name : 'entre colonias';
}

async function loadSimulation() {
  await assertDevDatabase('npm run simulate', { allowRealData: args['allow-real-data'] });
  const truck = await truckModel.findByEconomicNumber(args.truck);
  if (!truck) throw new Error(`No existe el camión ${args.truck}.`);
  const device = await gpsDeviceModel.findByTruck(truck.id);
  if (!device) throw new Error(`El camión ${args.truck} no tiene dispositivo GPS.`);
  const routeId = args.route
    ? Number(args.route)
    : (await assignmentModel.findActiveByTruck(truck.id))?.routeId;
  if (!routeId)
    throw new Error(`El camión ${args.truck} no tiene ruta asignada; usa --route <id>.`);
  const route = await routeModel.findWithColonias(routeId);
  if (!route) throw new Error(`No existe la ruta ${routeId}.`);
  return { truck, device, route };
}

async function send(apiUrl, device, key, position) {
  const response = await fetch(`${apiUrl}/api/v1/gps/positions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Id': device.deviceUid,
      'X-Device-Key': key,
    },
    body: JSON.stringify({
      lat: position.lat,
      lng: position.lng,
      recordedAt: position.recordedAt,
      speedKmh: position.speedKmh,
      heading: position.heading,
    }),
  });
  return response.status;
}

async function main() {
  const intervalS = Number(args.interval);
  if (intervalS < MIN_INTERVAL_S) {
    console.warn(
      `Aviso: el servidor acepta 12 posiciones por minuto; usa --interval ${MIN_INTERVAL_S} o más.`,
    );
  }
  const key = args['bad-key']
    ? randomBytes(32).toString('base64url')
    : (args.key ?? env.DEMO_GPS_DEVICE_KEY);
  if (!key)
    throw new Error('Falta la llave del GPS: usa --key o define DEMO_GPS_DEVICE_KEY en .env.');

  const { truck, device, route } = await loadSimulation();
  await closePool();

  const player = createRoutePlayer(route.path, {
    speedKmh: Number(args.speed),
    intervalS,
    stopEveryM: Number(args['stop-every']),
    stopSeconds: Number(args['stop-seconds']),
    startAtPct: Number(args['start-at']),
    pauseAtPct: args['pause-at'] === undefined ? null : Number(args['pause-at']),
    pauseSeconds: Number(args['pause-seconds']),
    loop: args.loop,
  });

  console.log(
    `Simulando ${truck.economicNumber} (${device.deviceUid}) en "${route.name}" (${Math.round(player.totalM)} m).`,
  );
  console.log('Ctrl+C para terminar.');

  while (!stopping) {
    const step = player.step(new Date());
    if (step.type === 'done') {
      console.log('Recorrido terminado.');
      break;
    }
    if (step.type === 'pause') {
      console.log(`Pausa de ${step.seconds} s sin enviar posiciones (para probar "Sin señal").`);
      await sleep(step.seconds * 1000);
      continue;
    }
    const percent = Math.round((step.progressM / step.totalM) * 100);
    try {
      const status = await send(args['api-url'], device, key, step);
      console.log(
        `[${String(percent).padStart(3)}%] ${coloniaAt(route, step.progressM)} · HTTP ${status}`,
      );
    } catch (error) {
      console.log(
        `[${String(percent).padStart(3)}%] sin conexión con la API (${error.cause?.code ?? error.message})`,
      );
    }
    await sleep(intervalS * 1000);
  }
}

main().catch(async (error) => {
  console.error(error.message);
  process.exitCode = 1;
  await closePool().catch(() => {});
});
