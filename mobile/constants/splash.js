// Loading screen (app/_layout.jsx): it lasts at least this long when the app opens. Only on
// open: signing in or up never shows it again. Change it here.
export const SPLASH_MIN_MS = 3000;
// From 99 % to 100 % once the session and the configuration are loaded.
export const SPLASH_FINISH_MS = 250;

/**
 * Pure: the percentage shown after `elapsed` ms. It goes smoothly from 0 to 99 during
 * SPLASH_MIN_MS and stays at 99 until `ready` (session + /config/public loaded); then 100.
 */
export function splashProgress(elapsed, ready, minMs = SPLASH_MIN_MS) {
  if (ready && elapsed >= minMs) return 100;
  const t = Math.min(1, Math.max(0, elapsed / minMs));
  // Ease out a little, so the count slows down near the end instead of stopping sharply.
  const eased = 1 - (1 - t) * (1 - t) * 0.35 - (1 - t) * 0.65;
  return Math.min(99, Math.floor(eased * 99 + 0.0001));
}
