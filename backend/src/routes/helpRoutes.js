import { Router } from 'express';
import * as helpController from '../controllers/helpController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireRole } from '../middlewares/requireRole.js';

export const helpRoutes = Router();

helpRoutes.use(authenticate, requireRole('citizen'));
helpRoutes.get('/faqs', helpController.faqs);
helpRoutes.get('/contact', helpController.contact);
