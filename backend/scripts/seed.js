// Loads the demo data (db/seeds/demo-data.json). Usage: npm run db:seed [-- --reset]
import { randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { closePool, withTransaction } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import * as seedModel from '../src/models/demoSeedModel.js';
import * as userModel from '../src/models/userModel.js';
import { hashPassword, isValidPassword } from '../src/services/auth/passwordService.js';
import { assertDevDatabase } from './lib/devGuard.js';
import { computeColoniaSpan, lengthMeters } from '../src/services/eta/routeGeometry.js';
import { generateKey, hashKey } from '../src/services/gps/deviceKeyService.js';
import { PRIVACY_NOTICE_VERSION } from '../src/config/constants.js';
import { makePoint, polygonCentroid } from '../src/utils/geo.js';

const METERS_PER_DEGREE = 111320;

/** Meters east/north of the center → [lng, lat]. */
function toLngLat(center, x, y) {
  const lat = center.lat + y / METERS_PER_DEGREE;
  const lng = center.lng + x / (METERS_PER_DEGREE * Math.cos((center.lat * Math.PI) / 180));
  return [Number(lng.toFixed(6)), Number(lat.toFixed(6))];
}

function boxPolygon(center, { west, south, east, north }) {
  const corners = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];
  return { type: 'Polygon', coordinates: [corners.map(([x, y]) => toLngLat(center, x, y))] };
}

function demoPassword() {
  if (env.DEMO_USER_PASSWORD) {
    if (!isValidPassword(env.DEMO_USER_PASSWORD)) {
      throw new Error('DEMO_USER_PASSWORD debe tener 8+ caracteres, una letra y un número.');
    }
    return { password: env.DEMO_USER_PASSWORD, generated: false };
  }
  return { password: `Demo${randomInt(100000, 999999)}x`, generated: true };
}

async function seed(data, { password, deviceKey }) {
  const { center } = data;
  const passwordHash = await hashPassword(password);

  await withTransaction(async (conn) => {
    await seedModel.deleteAll(conn);

    const coloniaIds = {};
    const zones = {};
    for (const colonia of data.colonias) {
      const zone = boxPolygon(center, colonia.box);
      zones[colonia.key] = zone;
      coloniaIds[colonia.key] = await seedModel.insertColonia(conn, {
        name: colonia.name,
        zone,
        centroid: polygonCentroid(zone),
      });
    }

    const routePath = {
      type: 'LineString',
      coordinates: data.route.path.map(([x, y]) => toLngLat(center, x, y)),
    };
    const routeId = await seedModel.insertRoute(conn, {
      name: data.route.name,
      path: routePath,
      pathLengthM: Math.round(lengthMeters(routePath)),
    });
    for (const [index, key] of data.route.colonias.entries()) {
      const span = computeColoniaSpan(routePath, zones[key]);
      if (!span) throw new Error(`El recorrido no pasa por la colonia ${key}`);
      await seedModel.insertRouteColonia(conn, {
        routeId,
        coloniaId: coloniaIds[key],
        position: index + 1,
        ...span,
      });
    }

    const { weekdays, startTime, endTime } = data.route.schedule;
    const scheduleIds = [];
    for (const weekday of weekdays) {
      scheduleIds.push(
        await seedModel.insertSchedule(conn, { routeId, weekday, startTime, endTime }),
      );
    }

    const users = {};
    for (const user of data.users) {
      const isCitizen = user.role === 'citizen';
      const id = await userModel.insert(
        {
          ...user,
          passwordHash,
          privacyAcceptedAt: isCitizen ? new Date() : null,
          privacyVersion: isCitizen ? PRIVACY_NOTICE_VERSION : null,
        },
        conn,
      );
      users[user.role] = id;
      if (user.home) {
        await seedModel.insertAddress(conn, {
          userId: id,
          addressText: user.home.addressText,
          coloniaId: coloniaIds[user.home.colonia],
          location: makePoint(...toLngLat(center, user.home.x, user.home.y)),
        });
      }
    }

    const truckId = await seedModel.insertTruck(conn, data.truck);
    await seedModel.insertDevice(conn, {
      truckId,
      deviceUid: data.truck.deviceUid,
      keyHash: hashKey(deviceKey),
    });
    await seedModel.insertAssignment(conn, {
      routeId,
      truckId,
      driverId: users.driver,
      assignedBy: users.admin,
    });
    for (const routeScheduleId of scheduleIds) {
      await seedModel.insertShift(conn, { driverId: users.driver, routeScheduleId, truckId });
    }

    for (const [index, faq] of data.faqs.entries()) {
      await seedModel.insertFaq(conn, { ...faq, position: index + 1 });
    }
    await seedModel.insertContact(conn, data.contact);
    for (const [key, value] of Object.entries(data.settings)) {
      await seedModel.insertSetting(conn, key, value);
    }
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      reset: { type: 'boolean', default: false },
      'allow-real-data': { type: 'boolean', default: false },
    },
  });
  // --reset empties every table, so the seed only runs on a development database.
  await assertDevDatabase('npm run db:seed', { allowRealData: values['allow-real-data'] });
  const data = JSON.parse(
    await readFile(path.join(env.BACKEND_ROOT, 'db', 'seeds', 'demo-data.json'), 'utf8'),
  );

  const existing = await userModel.findByEmail(data.users[0].email);
  if (existing && !values.reset) {
    console.log(
      'Los datos de demostración ya existen. Usa "npm run db:seed -- --reset" para recrearlos.',
    );
    return;
  }

  const { password, generated } = demoPassword();
  const deviceKey = env.DEMO_GPS_DEVICE_KEY || generateKey();
  await seed(data, { password, deviceKey });

  console.log('Datos de demostración cargados.');
  console.log(`Cuentas: ${data.users.map((u) => u.email).join(', ')}`);
  if (generated) {
    console.log(`Contraseña generada (se muestra una sola vez): ${password}`);
    console.log('Guárdala en DEMO_USER_PASSWORD de backend/.env para no perderla.');
  }
  if (!env.DEMO_GPS_DEVICE_KEY) {
    console.log(`Llave del GPS ${data.truck.deviceUid} (se muestra una sola vez): ${deviceKey}`);
    console.log('Guárdala en DEMO_GPS_DEVICE_KEY de backend/.env para usar el simulador.');
  }
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(closePool);
