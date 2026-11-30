import { useEffect, useState } from 'react';
import { useSocket } from './useSocket';

/**
 * Live position of the driver's own truck: the server sends truck:position to the driver of the
 * current assignment. Returns { lat, lng, heading, status } or null until the first one.
 */
export function useOwnTruckPosition(truckId) {
  const { socket } = useSocket();
  const [truck, setTruck] = useState(null);

  useEffect(() => {
    if (!socket || !truckId) return undefined;
    const onPosition = (payload) => {
      if (payload?.truckId !== truckId || !payload.position) return;
      setTruck({
        lat: payload.position.lat,
        lng: payload.position.lng,
        heading: payload.position.heading ?? 0,
        status: payload.displayStatus ?? 'on_route',
      });
    };
    socket.on('truck:position', onPosition);
    return () => socket.off('truck:position', onPosition);
  }, [socket, truckId]);

  return truck;
}
