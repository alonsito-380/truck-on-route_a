import { Router } from 'express';
import * as meController from '../controllers/meController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireRole } from '../middlewares/requireRole.js';

export const meRoutes = Router();

meRoutes.use(authenticate, requireRole('citizen', 'driver', 'admin'));
meRoutes.get('/', meController.getMe);
