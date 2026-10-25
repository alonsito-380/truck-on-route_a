import { z } from 'zod';
import { passwordSchema } from '../../services/auth/passwordService.js';
import { lineStringSchema, polygonSchema } from '../../utils/geo.js';

const id = z.coerce.number().int().positive();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Usa el formato HH:mm');
const name = (label, max) =>
  z
    .string({ error: `Escribe ${label}` })
    .trim()
    .min(1, `Escribe ${label}`)
    .max(max, `Máximo ${max} caracteres`);
const optionalText = (max) => z.string().trim().max(max, `Máximo ${max} caracteres`).optional();

export const idParams = z.object({ id });

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(25),
});

// --- Trucks and GPS devices ---

const economicNumber = name('el número económico', 20);
const plates = name('las placas', 15).transform((value) => value.toUpperCase());
const deviceUid = name('el identificador del GPS', 64);

export const truckCreateBody = z.object({
  economicNumber,
  plates,
  status: z.enum(['active', 'maintenance', 'out_of_service']).default('active'),
  deviceUid,
});

export const truckUpdateBody = z
  .object({
    economicNumber: economicNumber.optional(),
    plates: plates.optional(),
    status: z.enum(['active', 'maintenance', 'out_of_service']).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar');

export const deviceUpdateBody = z
  .object({ deviceUid: deviceUid.optional(), isEnabled: z.boolean().optional() })
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar');

// --- Drivers ---

const phone = z
  .string()
  .trim()
  .regex(/^\+?[\d\s-]{10,20}$/, 'Escribe un teléfono de 10 dígitos');

export const driverListQuery = pageQuery.extend({
  status: z.enum(['active', 'disabled']).optional(),
  q: z.string().trim().max(60).optional(),
});

export const driverCreateBody = z.object({
  fullName: name('el nombre', 120),
  phone: phone.optional(),
  email: z.email('El correo no es válido').max(254).toLowerCase(),
  password: passwordSchema,
});

export const driverUpdateBody = z
  .object({
    fullName: name('el nombre', 120).optional(),
    phone: phone.optional(),
    status: z.enum(['active', 'disabled']).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar');

// --- Colonias ---

export const coloniaListQuery = z.object({ q: optionalText(60) });

export const coloniaCreateBody = z.object({
  name: name('el nombre de la colonia', 120),
  zone: polygonSchema,
});

export const coloniaUpdateBody = z
  .object({ name: name('el nombre de la colonia', 120).optional(), zone: polygonSchema.optional() })
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar');

// --- Routes, assignments and shifts ---

const routeColonias = z
  .array(z.object({ coloniaId: id, position: z.number().int().min(1) }))
  .min(1, 'Elige al menos una colonia')
  .refine(
    (rows) => new Set(rows.map((r) => r.coloniaId)).size === rows.length,
    'Una colonia aparece dos veces',
  )
  .refine(
    (rows) => new Set(rows.map((r) => r.position)).size === rows.length,
    'Dos colonias tienen la misma posición',
  );

const routeSchedules = z
  .array(
    z
      .object({ weekday: z.number().int().min(1).max(7), startTime: time, endTime: time })
      .refine((s) => s.startTime < s.endTime, 'La hora de fin debe ser después de la de inicio'),
  )
  .refine(
    (rows) => new Set(rows.map((r) => r.weekday)).size === rows.length,
    'Un día aparece dos veces',
  );

export const routeCreateBody = z.object({
  name: name('el nombre de la ruta', 80),
  path: lineStringSchema,
  colonias: routeColonias,
  schedules: routeSchedules,
});

export const routeUpdateBody = routeCreateBody
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar');

export const assignmentBody = z.object({ truckId: id, driverId: id });

export const shiftsBody = z.object({
  shifts: z
    .array(z.object({ routeScheduleId: id, truckId: id }))
    .max(7)
    .refine(
      (rows) => new Set(rows.map((r) => r.routeScheduleId)).size === rows.length,
      'Un turno aparece dos veces',
    ),
});

// --- Audit log ---

export const auditQuery = pageQuery.extend({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  userId: id.optional(),
  action: z.string().trim().max(60).optional(),
});
