import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { api } from '../services/api';

/**
 * When the phone's location is off, Android shows its own dialog to turn it on. If the citizen
 * says no, the app keeps working with the search box.
 */
async function ensureLocationOn() {
  const enabled = await Promise.resolve(Location.hasServicesEnabledAsync?.()).catch(() => true);
  if (enabled !== false || Platform.OS !== 'android') return true;
  try {
    await Location.enableNetworkProviderAsync();
    return true;
  } catch {
    return false;
  }
}

/** "Centro, Huauchinango" from the phone's reverse geocoder, or null. */
async function placeLabelOf({ lat, lng }) {
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (!place) return null;
    const area = place.district || place.subregion || place.name;
    const city = place.city || place.subregion || place.region;
    return [area, city]
      .filter((part, index, all) => part && all.indexOf(part) === index)
      .join(', ');
  } catch {
    return null;
  }
}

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
  // "Centro, Huauchinango": where the citizen is, from the phone's reverse geocoder.
  placeLabel: null,
  locating: false,
  pending: null,

  /** Reads the permission without asking; locates when it is already granted. */
  async init() {
    if (get().permission !== 'checking') return get();
    const { status } = await Location.getForegroundPermissionsAsync().catch(() => ({
      status: 'denied',
    }));
    set({ permission: status });
    if (status === 'granted') {
      await ensureLocationOn();
      await get().locate();
    }
    return get();
  },

  /** Asks the system for the permission (after the app explained why) and locates. */
  async request() {
    const { status } = await Location.requestForegroundPermissionsAsync().catch(() => ({
      status: 'denied',
    }));
    set({ permission: status });
    if (status === 'granted') {
      await ensureLocationOn();
      await get().locate();
    }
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
        const [found, label] = await Promise.all([
          api.get(`/colonias/locate?lat=${here.lat}&lng=${here.lng}`).catch(() => null),
          placeLabelOf(here),
        ]);
        set({ colonia: found?.colonia ?? null, match: found?.match ?? null, placeLabel: label });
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
