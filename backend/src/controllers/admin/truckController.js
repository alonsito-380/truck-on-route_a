import { withTransaction } from '../../config/db.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as driverReportModel from '../../models/driverReportModel.js';
import * as gpsDeviceModel from '../../models/gpsDeviceModel.js';
import * as truckModel from '../../models/truckModel.js';
import { record } from '../../services/audit/auditService.js';
import { generateKey, hashKey } from '../../services/gps/deviceKeyService.js';
import { displayStatus } from '../../services/trucks/displayStatus.js';
import { emitToAdmins, emitToRoute } from '../../sockets/emitters.js';
import { isDuplicateKey } from '../../utils/sql.js';
import { paginate } from './paginate.js';

const withStatus = (truck) => ({
  ...truck,
  displayStatus: displayStatus(truck, { hasAssignment: Boolean(truck.route) }),
});

/** Which UNIQUE index rejected the row, as a field error for the form. */
function duplicateError(error) {
  const message = String(error.sqlMessage ?? error.message);
  const fields = {};
  if (message.includes('economic_number'))
    fields.economicNumber = 'Ya existe un camión con ese número';
  if (message.includes('plates')) fields.plates = 'Ya existe un camión con esas placas';
  if (message.includes('uid')) fields.deviceUid = 'Ese GPS ya está registrado en otro camión';
  return new AppError(409, 'CONFLICT', 'Ya existe un registro con esos datos', fields);
}

async function findOrFail(id) {
  const truck = await truckModel.findAdminById(id);
  if (!truck || truck.status === 'retired') {
    throw new AppError(404, 'NOT_FOUND', 'No encontramos ese camión');
  }
  return truck;
}

export async function list(req, res) {
  const { q, displayStatus: status } = req.valid.query;
  const needle = q?.toLowerCase();
  const [all, openReports] = await Promise.all([
    truckModel.list(),
    driverReportModel.openCountByTruck(),
  ]);
  // Problems reported by the drivers and not attended yet (shown as a notice in the list).
  const trucks = all
    .map((truck) => ({ ...withStatus(truck), openReports: openReports.get(truck.id) ?? 0 }))
    .filter((t) => !status || t.displayStatus === status)
    .filter(
      (t) =>
        !needle ||
        [t.economicNumber, t.plates, t.device?.deviceUid, t.route?.name, t.driver?.fullName].some(
          (value) => value?.toLowerCase().includes(needle),
        ),
    );
  return res.json(paginate(trucks, req.valid.query));
}

export async function getById(req, res) {
  return res.json(withStatus(await findOrFail(req.valid.params.id)));
}

/** The device key is returned only here and by rotateKey; only its hash is stored. */
export async function create(req, res) {
  const { economicNumber, plates, status, deviceUid } = req.valid.body;
  const deviceKey = generateKey();
  let id;
  try {
    id = await withTransaction(async (conn) => {
      const truckId = await truckModel.insert(conn, { economicNumber, plates, status });
      await gpsDeviceModel.insert(conn, { truckId, deviceUid, keyHash: hashKey(deviceKey) });
      await record(conn, {
        userId: req.user.id,
        action: 'truck.create',
        entityType: 'truck',
        entityId: truckId,
        details: { economicNumber, status, deviceUid },
      });
      return truckId;
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw duplicateError(error);
    throw error;
  }
  const truck = withStatus(await truckModel.findAdminById(id));
  return res.status(201).json({ truck, deviceKey });
}

export async function update(req, res) {
  const { id } = req.valid.params;
  const before = await findOrFail(id);
  try {
    await withTransaction(async (conn) => {
      await truckModel.update(conn, id, req.valid.body);
      await record(conn, {
        userId: req.user.id,
        action: 'truck.update',
        entityType: 'truck',
        entityId: id,
        details: { changes: req.valid.body },
      });
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw duplicateError(error);
    throw error;
  }

  const truck = withStatus(await truckModel.findAdminById(id));
  if (truck.status !== before.status) {
    const payload = {
      truckId: id,
      displayStatus: truck.displayStatus,
      lastReceivedAt: truck.lastReceivedAt ? new Date(truck.lastReceivedAt).toISOString() : null,
    };
    emitToAdmins('truck:status', payload);
    if (truck.route) emitToRoute(truck.route.id, 'truck:status', payload);
  }
  return res.json(truck);
}

/** Baja (FR-047): the truck stays for history and its GPS is rejected from now on. */
export async function retire(req, res) {
  const { id } = req.valid.params;
  const truck = await findOrFail(id);
  if (truck.route) {
    throw new AppError(409, 'CONFLICT', 'Quita la asignación del camión antes de darlo de baja');
  }
  await withTransaction(async (conn) => {
    await truckModel.retire(conn, id);
    await record(conn, {
      userId: req.user.id,
      action: 'truck.retire',
      entityType: 'truck',
      entityId: id,
    });
  });
  return res.status(204).end();
}

/** New device key: the previous one stops working at once. */
export async function rotateKey(req, res) {
  const { id } = req.valid.params;
  await findOrFail(id);
  const deviceKey = generateKey();
  await withTransaction(async (conn) => {
    const updated = await gpsDeviceModel.updateKey(conn, id, hashKey(deviceKey));
    if (!updated) throw new AppError(404, 'NOT_FOUND', 'Este camión no tiene GPS registrado');
    await record(conn, {
      userId: req.user.id,
      action: 'device.rotate_key',
      entityType: 'truck',
      entityId: id,
    });
  });
  return res.json({ deviceKey });
}

export async function updateDevice(req, res) {
  const { id } = req.valid.params;
  await findOrFail(id);
  try {
    await withTransaction(async (conn) => {
      const updated = await gpsDeviceModel.update(conn, id, req.valid.body);
      if (!updated) throw new AppError(404, 'NOT_FOUND', 'Este camión no tiene GPS registrado');
      await record(conn, {
        userId: req.user.id,
        action: 'device.update',
        entityType: 'truck',
        entityId: id,
        details: { changes: req.valid.body },
      });
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw duplicateError(error);
    throw error;
  }
  return res.json(withStatus(await truckModel.findAdminById(id)));
}
