import { applyPosition, applyStatus, homeEtaFrom } from '../services/liveUpdates';

const tracking = (overrides = {}) => ({
  state: 'tracking',
  route: { id: 3, name: 'Ruta 3', path: null, colonias: [] },
  truck: {
    id: 7,
    economicNumber: 'R-07',
    displayStatus: 'on_route',
    position: { lat: 19.4, lng: -99.1, recordedAt: '2026-10-23T14:00:00Z' },
    progressM: 500,
    avgSpeedMps: 2,
  },
  eta: {
    colonia: { status: 'approaching', etaSeconds: 350 },
    home: { status: 'approaching', etaSeconds: 450, homeProgressM: 1400 },
  },
  etaMayBeInaccurate: false,
  ...overrides,
});

const position = (overrides = {}) => ({
  truckId: 7,
  routeId: 3,
  position: { lat: 19.41, lng: -99.11, heading: 90, recordedAt: '2026-10-23T14:01:00Z' },
  progressM: 800,
  avgSpeedMps: 2,
  etas: [
    { coloniaId: 10, status: 'approaching', etaSeconds: 200 },
    { coloniaId: 11, status: 'passed', passedAt: '2026-10-23T13:40:00Z' },
  ],
  displayStatus: 'on_route',
  ...overrides,
});

describe('homeEtaFrom', () => {
  it('computes (home − progress) / speed, or passed', () => {
    expect(homeEtaFrom(1400, 800, 2)).toEqual({
      status: 'approaching',
      etaSeconds: 300,
      homeProgressM: 1400,
    });
    expect(homeEtaFrom(1400, 1500, 2).status).toBe('passed');
  });
});

describe('applyPosition', () => {
  it('moves the truck and updates the ETAs of the colonia and the home', () => {
    const next = applyPosition(tracking(), 10, position());
    expect(next.truck.position).toMatchObject({ lat: 19.41, lng: -99.11, heading: 90 });
    expect(next.truck.progressM).toBe(800);
    expect(next.eta.colonia).toEqual({ status: 'approaching', etaSeconds: 200 });
    expect(next.eta.home).toEqual({ status: 'approaching', etaSeconds: 300, homeProgressM: 1400 });
  });

  it('shows "passed" for a colonia the truck already left', () => {
    const next = applyPosition(tracking(), 11, position());
    expect(next.eta.colonia).toEqual({ status: 'passed', passedAt: '2026-10-23T13:40:00Z' });
  });

  it('asks for a new snapshot when the event is for another route or the truck just started', () => {
    expect(applyPosition(tracking(), 10, position({ routeId: 4 }))).toBeNull();
    expect(applyPosition({ state: 'no_truck' }, 10, position())).toBeNull();
    const scheduled = tracking({
      eta: { colonia: { status: 'scheduled', approxTime: '07:15' }, home: null },
    });
    expect(applyPosition(scheduled, 10, position())).toBeNull();
  });
});

describe('applyStatus', () => {
  it('marks the ETA as inaccurate when the truck loses signal', () => {
    const next = applyStatus(tracking(), { truckId: 7, displayStatus: 'no_signal' });
    expect(next.truck.displayStatus).toBe('no_signal');
    expect(next.etaMayBeInaccurate).toBe(true);
  });

  it('ignores other trucks', () => {
    const live = tracking();
    expect(applyStatus(live, { truckId: 99, displayStatus: 'no_signal' })).toBe(live);
  });
});
