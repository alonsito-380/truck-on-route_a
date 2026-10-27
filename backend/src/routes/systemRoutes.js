import { Router } from 'express';
import * as systemController from '../controllers/systemController.js';

/** Mounted at the root (outside /api/v1) for health checks. */
export const healthRoutes = Router();
healthRoutes.get('/healthz', systemController.healthz);
healthRoutes.get('/readyz', (req, res) => systemController.readyz(req, res));

/** Mounted under /api/v1. Public: the app reads it before signing in. */
export const systemRoutes = Router();
systemRoutes.get('/config/public', systemController.publicConfig);
systemRoutes.get('/privacyNotice', systemController.privacyNotice);
