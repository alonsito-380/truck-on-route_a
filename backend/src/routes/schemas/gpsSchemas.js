import { z } from 'zod';
import { GPS_MAX_BATCH } from '../../config/constants.js';

const MAX_FUTURE_MS = 60 * 1000;
const MAX_PAST_MS = 24 * 60 * 60 * 1000;

const recordedAt = z.iso.datetime({ offset: true, error: 'recordedAt debe ser ISO-8601' }).refine(
  (value) => {
    const time = new Date(value).getTime();
    const now = Date.now();
    return time <= now + MAX_FUTURE_MS && time >= now - MAX_PAST_MS;
  },
  {
    error:
      'recordedAt no puede estar a más de 1 minuto en el futuro ni a más de 24 horas en el pasado',
  },
);

export const positionSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  recordedAt,
  speedKmh: z.number().min(0).max(200).optional(),
  heading: z.number().int().min(0).max(359).optional(),
});

/** One position, or a batch of up to GPS_MAX_BATCH in `positions` (contracts/gps-ingest.md). */
export const gpsBodySchema = z
  .union([
    z.object({ positions: z.array(positionSchema).min(1).max(GPS_MAX_BATCH) }),
    positionSchema,
  ])
  .transform((body) => ('positions' in body ? body.positions : [body]));
