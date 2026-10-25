import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../services/api';
import { getSocket } from '../services/socket';

export const MONITOR_KEY = ['admin', 'monitor', 'trucks'];

const updateTruck = (trucks, truckId, change) =>
  trucks?.map((truck) => (truck.id === truckId ? { ...truck, ...change(truck) } : truck));

/**
 * Every truck for the monitor map: the GET /admin/monitor/trucks snapshot, kept current with
 * truck:position and truck:status from the admin:monitor room. assignment:changed reloads the
 * snapshot because it changes the route and driver names.
 */
export function useMonitorTrucks() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: MONITOR_KEY,
    queryFn: () => api.get('/admin/monitor/trucks'),
  });

  useEffect(() => {
    const socket = getSocket();
    const onPosition = (payload) =>
      queryClient.setQueryData(MONITOR_KEY, (trucks) =>
        updateTruck(trucks, payload.truckId, (truck) => ({
          displayStatus: payload.displayStatus ?? truck.displayStatus,
          position: {
            ...payload.position,
            receivedAt: new Date().toISOString(),
          },
        })),
      );
    const onStatus = (payload) =>
      queryClient.setQueryData(MONITOR_KEY, (trucks) =>
        updateTruck(trucks, payload.truckId, (truck) => ({
          displayStatus: payload.displayStatus,
          position: truck.position
            ? { ...truck.position, receivedAt: payload.lastReceivedAt ?? truck.position.receivedAt }
            : null,
        })),
      );
    const onAssignment = () => queryClient.invalidateQueries({ queryKey: MONITOR_KEY });

    socket.on('truck:position', onPosition);
    socket.on('truck:status', onStatus);
    socket.on('assignment:changed', onAssignment);
    // After a reconnection the events missed meanwhile are gone: reload the snapshot.
    socket.on('connect', onAssignment);
    return () => {
      socket.off('truck:position', onPosition);
      socket.off('truck:status', onStatus);
      socket.off('assignment:changed', onAssignment);
      socket.off('connect', onAssignment);
    };
  }, [queryClient]);

  return query;
}
