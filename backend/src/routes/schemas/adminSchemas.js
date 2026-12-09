import { z } from 'zod';
import { passwordSchema } from '../../services/auth/passwordService.js';
import { lineStringSchema, polygonSchema } from '../../utils/geo.js';
import { phoneSchema } from '../../utils/phone.js';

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

export const truckListQuery = pageQuery.extend({
  q: z.string().trim().max(60).optional(),
  displayStatus: z.enum(['on_route', 'no_signal', 'out_of_service', 'idle']).optional(),
});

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

const phone = phoneSchema;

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

// --- Users (any role) ---

const role = z.enum(['citizen', 'driver', 'admin'], { error: 'Rol no válido' });

export const userListQuery = pageQuery.extend({
  role: role.optional(),
  status: z.enum(['active', 'disabled', 'deleted']).optional(),
  q: z.string().trim().max(60).optional(),
});

export const userCreateBody = driverCreateBody.extend({
  role: z.enum(['driver', 'admin'], { error: 'Solo se pueden crear choferes y administradores' }),
});

export const userUpdateBody = z
  .object({
    fullName: name('el nombre', 120).optional(),
    phone: phone.optional(),
    role: role.optional(),
    status: z.enum(['active', 'disabled']).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar');

// --- Colonias ---

export const coloniaListQuery = z.object({ q: optionalText(60) });

export const coloniaCreateBody = z.object({
  name: name('el nombre de la colonia', 120),
  zone: polygonSchema,
});

export const coloniaLookupQuery = z.object({
  name: name('el nombre de la colonia', 120),
  radiusM: z.coerce
    .number()
    .int()
    .min(100, 'El radio mínimo es 100 m')
    .max(1000, 'El radio máximo es 1000 m')
    .default(300),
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

export const routePathBody = z.object({
  coloniaIds: z
    .array(id)
    .min(1, 'Elige al menos una colonia')
    .max(50, 'Máximo 50 colonias por ruta')
    .refine((ids) => new Set(ids).size === ids.length, 'Una colonia aparece dos veces'),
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

// --- Settings ---

export const settingsBody = z
  .object({
    defaultAvgSpeedKmh: z
      .number({ error: 'Escribe la velocidad en km/h' })
      .min(3, 'La velocidad mínima es 3 km/h')
      .max(60, 'La velocidad máxima es 60 km/h')
      .optional(),
    privacyNoticeVersion: name('la versión del aviso', 20).optional(),
    privacyNoticeText: z
      .string()
      .trim()
      .min(50, 'El aviso es demasiado corto')
      .max(20000, 'Máximo 20000 caracteres')
      .optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar')
  .refine(
    (body) => body.privacyNoticeText === undefined || body.privacyNoticeVersion !== undefined,
    {
      error: 'Si cambias el texto del aviso, cambia también su versión',
      path: ['privacyNoticeVersion'],
    },
  );

// --- Help content ---

const faqFields = {
  question: name('la pregunta', 255),
  answer: z
    .string({ error: 'Escribe la respuesta' })
    .trim()
    .min(1, 'Escribe la respuesta')
    .max(5000),
  position: z.number().int().min(0).max(65535),
  isPublished: z.boolean(),
};

export const faqCreateBody = z.object({
  ...faqFields,
  position: faqFields.position.default(0),
  isPublished: faqFields.isPublished.default(true),
});

export const faqUpdateBody = z
  .object(faqFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar');

export const contactBody = z.object({
  phone: phoneSchema,
  email: z.email('Escribe un correo válido').max(254).toLowerCase(),
  officeHours: optionalText(120),
});

export const reportListQuery = z.object({
  status: z.enum(['open', 'all']).default('open'),
});
