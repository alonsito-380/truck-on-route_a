import { Router } from 'express';
import { z } from 'zod';
import * as meController from '../controllers/meController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { photoUpload } from '../middlewares/photoUpload.js';
import { perMinute } from '../middlewares/rateLimit.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { passwordSchema } from '../services/auth/passwordService.js';
import { pointSchema } from '../utils/geo.js';
import { phoneSchema } from '../utils/phone.js';

const nothingToSave = (body) => Object.keys(body).length > 0;

const profileSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Escribe tu nombre').max(120).optional(),
    phone: phoneSchema.optional(),
    email: z.email('Escribe un correo válido').max(254).toLowerCase().optional(),
  })
  .refine(nothingToSave, 'No hay cambios que guardar');

const preferencesSchema = z
  .object({
    notificationsEnabled: z.boolean().optional(),
    remindersEnabled: z.boolean().optional(),
    theme: z.enum(['light', 'dark', 'system'], { error: 'Tema no válido' }).optional(),
  })
  .refine(nothingToSave, 'No hay cambios que guardar');

const passwordChangeSchema = z.object({
  currentPassword: z.string({ error: 'Escribe tu contraseña actual' }).min(1).max(72),
  newPassword: passwordSchema,
});

const addressSchema = z.object({
  addressText: z.string().trim().min(1, 'Escribe tu dirección').max(255),
  location: pointSchema,
  coloniaId: z.number().int().positive().optional(),
});

const coloniaSchema = z.object({ coloniaId: z.number().int().positive() });

const sessionParams = z.object({ id: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/) });

const pushTokenSchema = z.object({
  expoPushToken: z
    .string()
    .trim()
    .regex(/^(Expo|Exponent)PushToken\[.+\]$/, 'Token de notificaciones no válido')
    .max(255),
});

const deleteSchema = z.object({
  password: z.string({ error: 'Escribe tu contraseña' }).min(1, 'Escribe tu contraseña').max(72),
});

// Routes for every role go here; citizen-only routes (address, photo, push tokens, DELETE /me)
// add requireRole('citizen') on their own line.
export const meRoutes = Router();
const citizenOnly = requireRole('citizen');

meRoutes.use(authenticate, requireRole('citizen', 'driver', 'admin'));
meRoutes.get('/', meController.getMe);
meRoutes.get(
  '/export',
  perMinute(5, { keyGenerator: (req) => `export:${req.user.id}` }),
  meController.exportData,
);
meRoutes.patch('/', validate({ body: profileSchema }), meController.updateProfile);
meRoutes.patch(
  '/preferences',
  validate({ body: preferencesSchema }),
  meController.updatePreferences,
);
meRoutes.put('/password', validate({ body: passwordChangeSchema }), meController.changePassword);
meRoutes.put(
  '/privacy',
  validate({ body: z.object({ version: z.string().min(1).max(20) }) }),
  meController.acceptPrivacy,
);
meRoutes.get('/sessions', meController.listSessions);
meRoutes.delete('/sessions/:id', validate({ params: sessionParams }), meController.closeSession);

meRoutes.put('/photo', citizenOnly, photoUpload, meController.putPhoto);
meRoutes.get('/photo', citizenOnly, meController.getPhoto);
meRoutes.put('/address', citizenOnly, validate({ body: addressSchema }), meController.putAddress);
meRoutes.put('/colonia', citizenOnly, validate({ body: coloniaSchema }), meController.putColonia);
meRoutes.post(
  '/pushTokens',
  citizenOnly,
  validate({ body: pushTokenSchema }),
  meController.registerPushToken,
);
meRoutes.delete('/', citizenOnly, validate({ body: deleteSchema }), meController.deleteMe);
