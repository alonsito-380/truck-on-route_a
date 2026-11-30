import * as gpsDeviceModel from '../models/gpsDeviceModel.js';
import { verifyKey } from '../services/gps/deviceKeyService.js';
import { AppError } from './errorHandler.js';

const unauthorized = () =>
  new AppError(401, 'DEVICE_UNAUTHORIZED', 'Dispositivo no registrado o llave inválida');

/**
 * Checks a device id and key (FR-009, FR-010). Unknown, disabled or wrong-key devices get the
 * same 401 (no hint about which part failed); retired trucks get 403.
 * Returns { device: { id, deviceUid }, truck }.
 */
export async function authenticateDevice(deviceUid, key) {
  if (
    typeof deviceUid !== 'string' ||
    typeof key !== 'string' ||
    !deviceUid ||
    !key ||
    deviceUid.length > 64 ||
    key.length > 128
  ) {
    throw unauthorized();
  }
  const device = await gpsDeviceModel.findByUidWithTruck(deviceUid);
  // The key is always hashed and compared, even for unknown devices, so timing reveals nothing.
  const keyOk = verifyKey(key, device?.keyHash ?? '0'.repeat(64));
  if (!device || !device.isEnabled || !keyOk) throw unauthorized();
  if (device.truck.status === 'retired') {
    throw new AppError(403, 'TRUCK_RETIRED', 'El camión está dado de baja');
  }
  return { device: { id: device.id, deviceUid: device.deviceUid }, truck: device.truck };
}

/** Express middleware for the native endpoint: X-Device-Id and X-Device-Key headers. */
export async function deviceAuth(req, _res, next) {
  try {
    const { device, truck } = await authenticateDevice(
      req.get('x-device-id'),
      req.get('x-device-key'),
    );
    req.device = device;
    req.truck = truck;
    return next();
  } catch (error) {
    return next(error);
  }
}
