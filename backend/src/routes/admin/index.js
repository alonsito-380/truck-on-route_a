import { Router } from 'express';
import * as assignmentController from '../../controllers/admin/assignmentController.js';
import * as auditController from '../../controllers/admin/auditController.js';
import * as dashboardController from '../../controllers/admin/dashboardController.js';
import * as coloniaController from '../../controllers/admin/coloniaController.js';
import * as driverController from '../../controllers/admin/driverController.js';
import * as helpAdminController from '../../controllers/admin/helpAdminController.js';
import * as reportController from '../../controllers/admin/reportController.js';
import * as monitorController from '../../controllers/admin/monitorController.js';
import * as routeController from '../../controllers/admin/routeController.js';
import * as settingsController from '../../controllers/admin/settingsController.js';
import * as shiftController from '../../controllers/admin/shiftController.js';
import * as truckController from '../../controllers/admin/truckController.js';
import * as userAdminController from '../../controllers/admin/userAdminController.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requireRole } from '../../middlewares/requireRole.js';
import { validate } from '../../middlewares/validate.js';
import * as s from '../schemas/adminSchemas.js';

const byId = validate({ params: s.idParams });

const trucks = Router();
trucks.get('/', validate({ query: s.truckListQuery }), truckController.list);
trucks.post('/', validate({ body: s.truckCreateBody }), truckController.create);
trucks.get('/:id', byId, truckController.getById);
trucks.patch(
  '/:id',
  validate({ params: s.idParams, body: s.truckUpdateBody }),
  truckController.update,
);
trucks.delete('/:id', byId, truckController.retire);
trucks.post('/:id/device/rotateKey', byId, truckController.rotateKey);
trucks.patch(
  '/:id/device',
  validate({ params: s.idParams, body: s.deviceUpdateBody }),
  truckController.updateDevice,
);

const drivers = Router();
drivers.get('/', validate({ query: s.driverListQuery }), driverController.list);
drivers.post('/', validate({ body: s.driverCreateBody }), driverController.create);
drivers.get('/:id', byId, driverController.getById);
drivers.patch(
  '/:id',
  validate({ params: s.idParams, body: s.driverUpdateBody }),
  driverController.update,
);
drivers.get('/:id/shifts', byId, shiftController.list);
drivers.put(
  '/:id/shifts',
  validate({ params: s.idParams, body: s.shiftsBody }),
  shiftController.replace,
);

const colonias = Router();
colonias.get('/', validate({ query: s.coloniaListQuery }), coloniaController.list);
colonias.get('/lookup', validate({ query: s.coloniaLookupQuery }), coloniaController.lookup);
colonias.post('/', validate({ body: s.coloniaCreateBody }), coloniaController.create);
colonias.patch(
  '/:id',
  validate({ params: s.idParams, body: s.coloniaUpdateBody }),
  coloniaController.update,
);
colonias.delete('/:id', byId, coloniaController.deactivate);

const routes = Router();
routes.get('/', validate({ query: s.pageQuery }), routeController.list);
routes.post('/', validate({ body: s.routeCreateBody }), routeController.create);
routes.post('/generatePath', validate({ body: s.routePathBody }), routeController.generatePath);
routes.get('/:id', byId, routeController.getById);
routes.patch(
  '/:id',
  validate({ params: s.idParams, body: s.routeUpdateBody }),
  routeController.update,
);
routes.delete('/:id', byId, routeController.deactivate);
routes.put(
  '/:id/assignment',
  validate({ params: s.idParams, body: s.assignmentBody }),
  assignmentController.put,
);
routes.delete('/:id/assignment', byId, assignmentController.remove);

const users = Router();
users.get('/', validate({ query: s.userListQuery }), userAdminController.list);
users.post('/', validate({ body: s.userCreateBody }), userAdminController.create);
users.patch(
  '/:id',
  validate({ params: s.idParams, body: s.userUpdateBody }),
  userAdminController.update,
);

const faqs = Router();
faqs.get('/', helpAdminController.listFaqs);
faqs.post('/', validate({ body: s.faqCreateBody }), helpAdminController.createFaq);
faqs.patch(
  '/:id',
  validate({ params: s.idParams, body: s.faqUpdateBody }),
  helpAdminController.updateFaq,
);
faqs.delete('/:id', byId, helpAdminController.deleteFaq);

/** Everything under /admin requires an admin session; every write is audited. */
export const adminRoutes = Router();

adminRoutes.use(authenticate, requireRole('admin'));
adminRoutes.use('/trucks', trucks);
adminRoutes.use('/drivers', drivers);
adminRoutes.use('/colonias', colonias);
adminRoutes.use('/routes', routes);
adminRoutes.get('/monitor/trucks', monitorController.trucks);
adminRoutes.get('/dashboard', (req, res) => dashboardController.summary(req, res));
adminRoutes.get('/auditLogs', validate({ query: s.auditQuery }), auditController.list);
adminRoutes.get('/auditLogs/actions', auditController.actions);
adminRoutes.use('/users', users);
adminRoutes.get('/settings', settingsController.get);
adminRoutes.patch('/settings', validate({ body: s.settingsBody }), settingsController.update);
adminRoutes.use('/faqs', faqs);
adminRoutes.get('/reports', validate({ query: s.reportListQuery }), reportController.list);
adminRoutes.post('/reports/:id/resolve', byId, reportController.resolve);
adminRoutes.get('/contactInfo', helpAdminController.getContact);
adminRoutes.put('/contactInfo', validate({ body: s.contactBody }), helpAdminController.putContact);
