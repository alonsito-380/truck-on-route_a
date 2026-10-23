import { useEffect, useState } from 'react';

/** Current time, refreshed every `intervalMs` (for "hace X min"). */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** The value after it stopped changing for `delayMs` (search as you type). */
export function useDebouncedValue(value, delayMs = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * The value at most once per `intervalMs`, for screen-reader announcements of the ETA
 * (plan.md: announce at most once per minute).
 */
export function useThrottledValue(value, intervalMs = 60000) {
  const [state, setState] = useState({ value, at: 0 });
  useEffect(() => {
    if (value === state.value) return undefined;
    const wait = Math.max(0, state.at + intervalMs - Date.now());
    const timer = setTimeout(() => setState({ value, at: Date.now() }), wait);
    return () => clearTimeout(timer);
  }, [value, state, intervalMs]);
  return state.value;
}
