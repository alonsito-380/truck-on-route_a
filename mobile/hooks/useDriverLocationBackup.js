import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from '../services/api';

const SEND_EVERY_MS = 15000;

/** Position from expo-location → body of POST /driver/me/positions. */
export function toPositionBody({ coords, timestamp }, now = Date.now()) {
  const body = {
    lat: coords.latitude,
    lng: coords.longitude,
    // A phone clock ahead of the server would be rejected; never send a future time.
    recordedAt: new Date(Math.min(timestamp ?? now, now)).toISOString(),
  };
  if (typeof coords.speed === 'number' && coords.speed >= 0) {
    body.speedKmh = Math.min(Math.round(coords.speed * 3.6 * 10) / 10, 200);
  }
  if (typeof coords.heading === 'number' && coords.heading >= 0) {
    body.heading = Math.round(coords.heading) % 360;
  }
  return body;
}

/**
 * Backup GPS from the driver's phone (contracts/gps-ingest.md): while `active` (the driver has
 * an assignment) and the app is in the foreground, sends the location every 15 s. The server
 * only stores it when the truck's own GPS is silent. Expo Go has no background location, so it
 * stops when the app goes to the background.
 * Returns 'off' | 'asking' | 'denied' | 'device' (the truck GPS is working) | 'phone' | 'error'.
 */
export function useDriverLocationBackup(active) {
  const [state, setState] = useState('asking');
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const lastSent = useRef(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) =>
      setForeground(next === 'active'),
    );
    return () => subscription.remove();
  }, []);

  const running = Boolean(active) && foreground;

  useEffect(() => {
    if (!running) return undefined;
    let cancelled = false;
    let watcher = null;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync().catch(() => ({
        status: 'denied',
      }));
      if (cancelled) return;
      if (status !== 'granted') {
        setState('denied');
        return;
      }
      setState('device');
      watcher = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: SEND_EVERY_MS,
          distanceInterval: 10,
        },
        async (location) => {
          const now = Date.now();
          if (now - lastSent.current < SEND_EVERY_MS - 1000) return;
          lastSent.current = now;
          try {
            const result = await api.post('/driver/me/positions', toPositionBody(location, now));
            if (!cancelled) setState(result?.usedDevice ? 'device' : 'phone');
          } catch {
            if (!cancelled) setState('error');
          }
        },
      ).catch(() => {
        if (!cancelled) setState('error');
        return null;
      });
      if (cancelled) watcher?.remove();
    })();

    return () => {
      cancelled = true;
      watcher?.remove();
      setState('asking');
    };
  }, [running]);

  return running ? state : 'off';
}
