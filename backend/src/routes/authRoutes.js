import { Router } from 'express';
import { z } from 'zod';
import * as authController from '../controllers/authController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { perMinute } from '../middlewares/rateLimit.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { passwordSchema } from '../services/auth/passwordService.js';
import { phoneSchema } from '../utils/phone.js';

const email = z.email('Escribe un correo válido').max(254).toLowerCase();

const loginSchema = z.object({
  email: z.email('Escribe un correo válido').max(254),
  password: z.string().min(1, 'Escribe tu contraseña').max(72),
  client: z.enum(['mobile', 'web'], { error: 'Cliente no válido' }),
  deviceLabel: z.string().trim().min(1).max(120).default('Dispositivo'),
});

// Mobile sends the refresh token in the body; the panel sends it as a cookie.
const refreshSchema = z.object({ refreshToken: z.string().min(1).max(200).optional() });

// Unknown keys such as `role` are dropped: sign-up always creates a citizen (FR-006).
const registerSchema = z.object({
  fullName: z
    .string({ error: 'Escribe tu nombre' })
    .trim()
    .min(2, 'Escribe tu nombre')
    .max(120, 'Máximo 120 caracteres'),
  phone: phoneSchema,
  email,
  password: passwordSchema,
  privacyAccepted: z.literal(true, { error: 'Debes aceptar el aviso de privacidad' }),
  privacyVersion: z.string({ error: 'Falta la versión del aviso' }).min(1).max(20),
  deviceLabel: z.string().trim().min(1).max(120).default('Dispositivo'),
});

const forgotSchema = z.object({ email });

const resetSchema = z.object({
  email,
  code: z.string({ error: 'Escribe el código' }).regex(/^\d{6}$/, 'El código tiene 6 dígitos'),
  newPassword: passwordSchema,
});

export const authRoutes = Router();

authRoutes.use(perMinute(10));
// Besides the per-IP limit: at most 5 tries per minute for one account, from any IP.
const perAccount = perMinute(5, {
  keyGenerator: (req) =>
    `login:${String(req.body?.email ?? '')
      .trim()
      .toLowerCase()}`,
});
authRoutes.post('/login', perAccount, validate({ body: loginSchema }), authController.login);
authRoutes.post('/refresh', validate({ body: refreshSchema }), authController.refresh);
authRoutes.post(
  '/logout',
  authenticate,
  requireRole('citizen', 'driver', 'admin'),
  authController.logout,
);
authRoutes.post('/register', validate({ body: registerSchema }), authController.register);
authRoutes.post(
  '/password/forgot',
  perMinute(5),
  validate({ body: forgotSchema }),
  authController.forgotPassword,
);
authRoutes.post(
  '/password/reset',
  perMinute(5),
  validate({ body: resetSchema }),
  authController.resetPassword,
);
