import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

/**
 * Which colonia the map shows (FR-014, FR-015):
 * - permission granted → the colonia where the citizen is;
 * - denied (or not in any colonia) → the colonia of the registered home;
 * - neither → needsChoice, the citizen picks one with the search.
 * The location is only sent to /colonias/locate and never stored.
 */
export function useCurrentColonia(homeColonia) {
  const [permission, setPermission] = useState('checking');
  const [colonia, setColonia] = useState(null);
  const [locating, setLocating] = useState(false);

  const fallBackToHome = useCallback(() => {
    setColonia(homeColonia ? { ...homeColonia, source: 'home' } : null);
  }, [homeColonia]);

  const locate = useCallback(async () => {
    setLocating(true);
    try {
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { colonia: found } = await api.get(
        `/colonias/locate?lat=${coords.latitude}&lng=${coords.longitude}`,
      );
      if (found) setColonia({ ...found, source: 'location' });
      else fallBackToHome();
    } catch {
      fallBackToHome();
    } finally {
      setLocating(false);
    }
  }, [fallBackToHome]);

  useEffect(() => {
    let cancelled = false;
    Location.getForegroundPermissionsAsync()
      .catch(() => ({ status: 'denied' }))
      .then(({ status }) => {
        if (cancelled) return;
        setPermission(status);
        // Until the citizen decides, the map already shows the colonia of the home.
        if (status === 'granted') locate();
        else fallBackToHome();
      });
    return () => {
      cancelled = true;
    };
  }, [locate, fallBackToHome]);

  /** Called from the explanation screen, after the citizen chose to allow it. */
  const requestPermission = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync().catch(() => ({
      status: 'denied',
    }));
    setPermission(status);
    if (status === 'granted') await locate();
    else fallBackToHome();
  }, [locate, fallBackToHome]);

  /** "Ahora no": keep the home colonia without asking the system. */
  const declinePermission = useCallback(() => {
    setPermission('denied');
    fallBackToHome();
  }, [fallBackToHome]);

  const selectColonia = useCallback((selected) => {
    setColonia({ id: selected.id, name: selected.name, source: 'search' });
  }, []);

  return {
    colonia,
    permission,
    locating,
    needsChoice: !colonia && !locating && (permission === 'denied' || permission === 'granted'),
    requestPermission,
    declinePermission,
    selectColonia,
    recenterOnMe: locate,
  };
}
