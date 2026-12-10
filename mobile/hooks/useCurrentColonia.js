import { useCallback, useEffect, useState } from 'react';
import { useMyLocation } from './useMyLocation';

/**
 * Which colonia the map shows (FR-014, FR-015):
 * - permission granted → the colonia where the citizen is (or the nearest registered one);
 * - denied, or no colonia near → the colonia of the registered home;
 * - neither → needsChoice, the citizen picks one with the search.
 * The position is only sent to /colonias/locate and never stored (hooks/useMyLocation.js).
 */
export function useCurrentColonia(homeColonia) {
  const permission = useMyLocation((state) => state.permission);
  const located = useMyLocation((state) => state.colonia);
  const coords = useMyLocation((state) => state.coords);
  const locating = useMyLocation((state) => state.locating);
  const init = useMyLocation((state) => state.init);
  const request = useMyLocation((state) => state.request);
  const decline = useMyLocation((state) => state.decline);
  const locate = useMyLocation((state) => state.locate);
  const [searched, setSearched] = useState(null);

  useEffect(() => {
    init();
  }, [init]);

  const colonia =
    searched ??
    (located ? { ...located, source: 'location' } : null) ??
    (homeColonia ? { ...homeColonia, source: 'home' } : null);

  /** "Mi ubicación": locate again and show the colonia where the citizen is now. */
  const recenterOnMe = useCallback(async () => {
    setSearched(null);
    return locate();
  }, [locate]);

  const selectColonia = useCallback((selected) => {
    setSearched({ id: selected.id, name: selected.name, label: selected.label, source: 'search' });
  }, []);

  return {
    colonia,
    coords,
    permission,
    locating,
    needsChoice: !colonia && !locating && (permission === 'denied' || permission === 'granted'),
    requestPermission: request,
    declinePermission: decline,
    selectColonia,
    recenterOnMe,
  };
}
