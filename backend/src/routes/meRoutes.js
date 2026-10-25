import { Router } from 'express';
import { z } from 'zod';
import * as meController from '../controllers/meController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';

const preferencesSchema = z
  .object({
    notificationsEnabled: z.boolean().optional(),
    remindersEnabled: z.boolean().optional(),
    theme: z.enum(['light', 'dark', 'system'], { error: 'Tema no válido' }).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'No hay cambios que guardar');

// Routes for every role go here; citizen-only routes (address, photo, push tokens, DELETE /me)
// add requireRole('citizen') on their own line.
export const meRoutes = Router();

meRoutes.use(authenticate, requireRole('citizen', 'driver', 'admin'));
meRoutes.get('/', meController.getMe);
meRoutes.patch(
  '/preferences',
  validate({ body: preferencesSchema }),
  meController.updatePreferences,
);
