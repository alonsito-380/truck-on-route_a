import { useSyncExternalStore } from 'react';

const query = () => window.matchMedia('(prefers-color-scheme: dark)');

function subscribe(callback) {
  const media = query();
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

/** 'light' | 'dark', following the system (the panel has no manual theme switch). */
export function useColorScheme() {
  return useSyncExternalStore(
    subscribe,
    () => (query().matches ? 'dark' : 'light'),
    () => 'light',
  );
}
