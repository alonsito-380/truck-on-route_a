import * as truckModel from '../../models/truckModel.js';
import { displayStatus } from '../../services/trucks/displayStatus.js';

/** Initial snapshot of the monitor map; truck:position and truck:status keep it current. */
export async function trucks(_req, res) {
  const now = new Date();
  const rows = await truckModel.listForMonitor();
  return res.json(
    rows.map((truck) => ({
      id: truck.id,
      economicNumber: truck.economicNumber,
      displayStatus: displayStatus(truck, { now, hasAssignment: Boolean(truck.route) }),
      position:
        truck.lastLat === null || truck.lastLat === undefined
          ? null
          : {
              lat: Number(truck.lastLat),
              lng: Number(truck.lastLng),
              speedKmh: truck.lastSpeedKmh === null ? null : Number(truck.lastSpeedKmh),
              recordedAt: truck.lastRecordedAt,
              receivedAt: truck.lastReceivedAt,
            },
      route: truck.route,
      driver: truck.driver,
    })),
  );
}
