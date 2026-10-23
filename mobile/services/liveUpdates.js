// Applies Socket.IO events to the GET /colonias/:id/live snapshot (contracts/socket-events.md).

/** ETA to the home from the truck's progress: max(0, home − progress) / speed. */
export function homeEtaFrom(homeProgressM, progressM, avgSpeedMps) {
  if (progressM >= homeProgressM) return { status: 'passed', homeProgressM };
  return {
    status: 'approaching',
    etaSeconds: Math.ceil(Math.max(0, homeProgressM - progressM) / avgSpeedMps),
    homeProgressM,
  };
}

/**
 * New snapshot after a truck:position event, or null when the snapshot must be fetched again
 * (the event is for a route the snapshot does not show yet, or the truck just started).
 */
export function applyPosition(live, coloniaId, payload) {
  if (!live || live.state !== 'tracking' || live.route.id !== payload.routeId) return null;
  if (live.truck.id !== payload.truckId || live.eta.colonia.status === 'scheduled') return null;

  const coloniaEta = payload.etas.find((eta) => eta.coloniaId === coloniaId);
  const { coloniaId: _ignored, ...colonia } = coloniaEta ?? { status: live.eta.colonia.status };
  const home = live.eta.home
    ? homeEtaFrom(live.eta.home.homeProgressM, payload.progressM, payload.avgSpeedMps)
    : null;

  return {
    ...live,
    truck: {
      ...live.truck,
      displayStatus: payload.displayStatus,
      position: {
        lat: payload.position.lat,
        lng: payload.position.lng,
        heading: payload.position.heading,
        recordedAt: payload.position.recordedAt,
        receivedAt: new Date().toISOString(),
      },
      progressM: payload.progressM,
      avgSpeedMps: payload.avgSpeedMps,
    },
    eta: { colonia, home },
    etaMayBeInaccurate: payload.displayStatus === 'no_signal',
  };
}

/** New snapshot after a truck:status event (e.g. "Sin señal"), or the same one if unrelated. */
export function applyStatus(live, payload) {
  if (!live || live.state !== 'tracking' || live.truck.id !== payload.truckId) return live;
  return {
    ...live,
    truck: { ...live.truck, displayStatus: payload.displayStatus },
    etaMayBeInaccurate: payload.displayStatus === 'no_signal',
  };
}
