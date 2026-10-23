import * as gpsDeviceModel from '../models/gpsDeviceModel.js';
import { verifyKey } from '../services/gps/deviceKeyService.js';
import { AppError } from './errorHandler.js';

const unauthorized = () =>
  new AppError(401, 'DEVICE_UNAUTHORIZED', 'Dispositivo no registrado o llave inválida');

/**
 * Authenticates a GPS device with X-Device-Id and X-Device-Key (FR-009, FR-010). Unknown,
 * disabled or wrong-key devices get the same 401; retired trucks get 403.
 */
export async function deviceAuth(req, _res, next) {
  try {
    const deviceUid = req.get('x-device-id');
    const key = req.get('x-device-key');
    if (!deviceUid || !key || deviceUid.length > 64 || key.length > 128)
      return next(unauthorized());

    const device = await gpsDeviceModel.findByUidWithTruck(deviceUid);
    const keyOk = verifyKey(key, device?.keyHash);
    if (!device || !device.isEnabled || !keyOk) return next(unauthorized());
    if (device.truck.status === 'retired') {
      return next(new AppError(403, 'TRUCK_RETIRED', 'El camión está dado de baja'));
    }

    req.device = { id: device.id, deviceUid: device.deviceUid };
    req.truck = device.truck;
    return next();
  } catch (error) {
    return next(error);
  }
}
