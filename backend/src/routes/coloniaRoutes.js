import { Router } from 'express';
import { z } from 'zod';
import * as coloniaController from '../controllers/coloniaController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';

const idParams = z.object({ id: z.coerce.number().int().positive() });
const searchQuery = z.object({
  q: z.string().trim().min(1, 'Escribe el nombre de una colonia').max(60),
});
const locateQuery = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

export const coloniaRoutes = Router();

coloniaRoutes.use(authenticate, requireRole('citizen'));
coloniaRoutes.get('/', coloniaController.list);
coloniaRoutes.get('/places', validate({ query: searchQuery }), coloniaController.places);
coloniaRoutes.get('/search', validate({ query: searchQuery }), coloniaController.search);
coloniaRoutes.get('/locate', validate({ query: locateQuery }), coloniaController.locate);
coloniaRoutes.get('/:id', validate({ params: idParams }), coloniaController.getById);
coloniaRoutes.get('/:id/live', validate({ params: idParams }), coloniaController.live);
coloniaRoutes.get('/:id/calendar', validate({ params: idParams }), coloniaController.calendar);
