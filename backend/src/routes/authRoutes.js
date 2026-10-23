import { Router } from 'express';
import { z } from 'zod';
import * as authController from '../controllers/authController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { perMinute } from '../middlewares/rateLimit.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';

const loginSchema = z.object({
  email: z.email('Escribe un correo válido').max(254),
  password: z.string().min(1, 'Escribe tu contraseña').max(72),
  client: z.enum(['mobile', 'web'], { error: 'Cliente no válido' }),
  deviceLabel: z.string().trim().min(1).max(120).default('Dispositivo'),
});

// Mobile sends the refresh token in the body; the panel sends it as a cookie.
const refreshSchema = z.object({ refreshToken: z.string().min(1).max(200).optional() });

export const authRoutes = Router();

authRoutes.use(perMinute(10));
authRoutes.post('/login', validate({ body: loginSchema }), authController.login);
authRoutes.post('/refresh', validate({ body: refreshSchema }), authController.refresh);
authRoutes.post(
  '/logout',
  authenticate,
  requireRole('citizen', 'driver', 'admin'),
  authController.logout,
);
