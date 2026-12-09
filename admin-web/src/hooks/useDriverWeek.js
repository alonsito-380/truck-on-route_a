import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../services/api';

/** Days of the driver's week as { [weekday]: { routeScheduleId, truckId } } (strings for selects). */
const toWeek = (shifts) =>
  Object.fromEntries(
    shifts.map((s) => [
      s.weekday,
      { routeScheduleId: String(s.routeScheduleId), truckId: String(s.truck.id) },
    ]),
  );

/** State of one driver's week, shared by the table row (laptop) and the card (phone). */
export function useDriverWeek(driver, slotsByWeekday) {
  const queryClient = useQueryClient();
  const shiftsKey = ['admin', 'drivers', driver.id, 'shifts'];
  const shifts = useQuery({
    queryKey: shiftsKey,
    queryFn: () => api.get(`/admin/drivers/${driver.id}/shifts`),
  });
  const [draft, setDraft] = useState(null);
  const week = draft ?? toWeek(shifts.data?.shifts ?? []);

  const save = useMutation({
    mutationFn: () =>
      api.put(`/admin/drivers/${driver.id}/shifts`, {
        shifts: Object.values(week)
          .filter((day) => day.routeScheduleId && day.truckId)
          .map((day) => ({
            routeScheduleId: Number(day.routeScheduleId),
            truckId: Number(day.truckId),
          })),
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(shiftsKey, { shifts: result.shifts, warnings: [] });
      setDraft(null);
    },
  });

  function setDay(weekday, change) {
    const current = week[weekday] ?? { routeScheduleId: '', truckId: '' };
    const next = { ...current, ...change };
    if (change.routeScheduleId !== undefined) {
      // Suggest the truck of the route's current assignment.
      const slot = slotsByWeekday[weekday].find((s) => String(s.id) === change.routeScheduleId);
      if (slot?.truckId && !current.truckId) next.truckId = String(slot.truckId);
      if (!change.routeScheduleId) next.truckId = '';
    }
    setDraft({ ...week, [weekday]: next });
  }

  const incomplete = Object.values(week).some(
    (day) => Boolean(day.routeScheduleId) !== Boolean(day.truckId),
  );
  const warningDays = new Set((save.data?.warnings ?? []).map((w) => w.weekday));
  return { week, setDay, save, canSave: Boolean(draft) && !incomplete, warningDays };
}
