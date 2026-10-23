const MIN_HISTORY_MS = 5 * 60 * 1000;
const MIN_SPEED_MPS = 0.5;

/**
 * Average speed (m/s) over the samples of the last 30 minutes, stops included. With less than
 * five minutes of history it uses the default speed of the municipality.
 */
export function estimateSpeedMps(samples, defaultSpeedKmh) {
  const fallback = defaultSpeedKmh / 3.6;
  if (!samples || samples.length < 2) return fallback;
  const first = samples[0];
  const last = samples[samples.length - 1];
  const elapsedMs = last.t - first.t;
  if (elapsedMs < MIN_HISTORY_MS) return fallback;
  const speed = (last.progressM - first.progressM) / (elapsedMs / 1000);
  return speed > 0 ? Math.max(speed, MIN_SPEED_MPS) : fallback;
}
