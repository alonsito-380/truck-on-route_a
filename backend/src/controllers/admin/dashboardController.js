import { execute } from '../../config/db.js';
import * as driverReportModel from '../../models/driverReportModel.js';
import * as truckModel from '../../models/truckModel.js';
import { displayStatus } from '../../services/trucks/displayStatus.js';
import { serviceDate, weekday } from '../../utils/time.js';

const count = async (sql, params = []) => Number((await execute(sql, params))[0]?.total ?? 0);

/**
 * GET /admin/dashboard: the indicator cards of the panel's home. Truck statuses use the same
 * rule as the monitor (displayStatus), so the cards and the map always agree.
 */
export async function summary(_req, res, now = new Date()) {
  const trucks = await truckModel.list();
  const byStatus = { on_route: 0, no_signal: 0, out_of_service: 0, idle: 0 };
  for (const truck of trucks) {
    const status = displayStatus(truck, { now, hasAssignment: Boolean(truck.route) });
    if (status) byStatus[status] = (byStatus[status] ?? 0) + 1;
  }
  const [routesToday, activeAssignments, citizens, noticesToday, openReports] = await Promise.all([
    count(
      `SELECT COUNT(DISTINCT s.route_id) AS total
       FROM route_schedules s JOIN routes r ON r.id = s.route_id
       WHERE r.is_active = 1 AND s.weekday = ?`,
      [weekday(now)],
    ),
    count('SELECT COUNT(*) AS total FROM route_assignments WHERE unassigned_at IS NULL'),
    count("SELECT COUNT(*) AS total FROM users WHERE role = 'citizen' AND status = 'active'"),
    count('SELECT COUNT(*) AS total FROM notification_logs WHERE service_date = ?', [
      serviceDate(now),
    ]),
    driverReportModel.countOpen(),
  ]);
  return res.json({
    trucks: { total: trucks.length, ...byStatus },
    routesToday,
    activeAssignments,
    citizens,
    noticesToday,
    openReports,
  });
}
