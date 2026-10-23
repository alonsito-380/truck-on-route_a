// Pure ETA rules (R6): linear referencing over the route path.

/** Seconds until reaching `targetM` from `progressM` at `speedMps`, rounded up. */
function secondsTo(targetM, progressM, speedMps) {
  return Math.ceil(Math.max(0, targetM - progressM) / speedMps);
}

/** "Aproximadamente X minutos": rounded up, at least 1 minute. */
export function toEtaMinutes(seconds) {
  return Math.max(1, Math.ceil(seconds / 60));
}

/**
 * State of a colonia for a truck: approaching (with etaSeconds), inside, or passed (with
 * passedAt = when it entered, for "ya pasó a las HH:MM"). A colonia is passed once the truck
 * left its zone or went beyond its stretch of the route.
 */
export function colonyEta({ progressM, speedMps, entryProgressM, exitProgressM, visit = null }) {
  if (visit?.leftAt || progressM > exitProgressM) {
    return { status: 'passed', passedAt: visit?.enteredAt ?? null };
  }
  if (progressM >= entryProgressM) return { status: 'inside' };
  return { status: 'approaching', etaSeconds: secondsTo(entryProgressM, progressM, speedMps) };
}

/** ETA to the citizen's home: its projection on the path (homeProgressM). */
export function homeEta({ progressM, speedMps, homeProgressM }) {
  if (progressM >= homeProgressM) return { status: 'passed', homeProgressM };
  return {
    status: 'approaching',
    etaSeconds: secondsTo(homeProgressM, progressM, speedMps),
    homeProgressM,
  };
}

/** Sort key to pick, among several routes, the one that reaches the colonia first. */
export function etaRank(eta) {
  if (eta.status === 'inside') return 0;
  if (eta.status === 'approaching') return eta.etaSeconds;
  return Number.POSITIVE_INFINITY;
}
