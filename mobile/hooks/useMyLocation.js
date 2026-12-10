import * as Location from 'expo-location';
import { create } from 'zustand';
import { api } from '../services/api';

/**
 * Where the citizen is, shared by Mapa, Calendario and Mi colonia. The position stays on the
 * phone: it is only sent to GET /colonias/locate (not stored) to learn the colonia that
 * contains it, or the nearest registered one. Only the colonia the citizen saves is kept.
 *
 * permission: 'checking' | 'granted' | 'denied' | 'undetermined'
 * coords: { lat, lng } | null; colonia: { id, name, centroid } | null; match: 'inside' | 'nearest'
 */
export const useMyLocation = create((set, get) => ({
  permission: 'checking',
  coords: null,
  colonia: null,
  match: null,
  locating: false,
  pending: null,

  /** Reads the permission without asking; locates when it is already granted. */
  async init() {
    if (get().permission !== 'checking') return get();
    const { status } = await Location.getForegroundPermissionsAsync().catch(() => ({
      status: 'denied',
    }));
    set({ permission: status });
    if (status === 'granted') await get().locate();
    return get();
  },

  /** Asks the system for the permission (after the app explained why) and locates. */
  async request() {
    const { status } = await Location.requestForegroundPermissionsAsync().catch(() => ({
      status: 'denied',
    }));
    set({ permission: status });
    if (status === 'granted') await get().locate();
    return get();
  },

  decline() {
    set({ permission: 'denied' });
  },

  /** Current position → colonia. Concurrent calls share one request. */
  locate() {
    if (get().pending) return get().pending;
    const pending = (async () => {
      set({ locating: true });
      try {
        const { coords } = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const here = { lat: coords.latitude, lng: coords.longitude };
        set({ coords: here });
        const found = await api.get(`/colonias/locate?lat=${here.lat}&lng=${here.lng}`);
        set({ colonia: found?.colonia ?? null, match: found?.match ?? null });
      } catch {
        // Without a position (GPS off, no signal) the screens fall back to the home colonia.
      } finally {
        set({ locating: false, pending: null });
      }
      return get();
    })();
    set({ pending });
    return pending;
  },
}));
