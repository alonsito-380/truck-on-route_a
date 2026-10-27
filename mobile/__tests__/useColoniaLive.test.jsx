import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useColoniaLive } from '../hooks/useColoniaLive';
import { api } from '../services/api';

jest.mock('../services/api', () => ({ api: { get: jest.fn() } }));
const mockHandlers = {};
const mockSocket = {
  emit: jest.fn(),
  on: jest.fn((event, fn) => {
    mockHandlers[event] = fn;
  }),
  off: jest.fn(),
};
jest.mock('../hooks/useSocket', () => ({
  useSocket: () => ({ socket: mockSocket, connected: true }),
}));

const tracking = () => ({
  state: 'tracking',
  route: { id: 3 },
  truck: { id: 7, displayStatus: 'on_route', progressM: 100, avgSpeedMps: 5 },
  eta: { colonia: { status: 'approaching', etaSeconds: 600 }, home: null },
});

const positionFor = (routeId) => ({
  routeId,
  truckId: 7,
  displayStatus: 'on_route',
  position: { lat: 19.4, lng: -99.1, heading: 0, recordedAt: '2026-10-26T10:00:00.000Z' },
  progressM: 400,
  avgSpeedMps: 5,
  etas: [{ coloniaId: 12, status: 'approaching', etaSeconds: 300 }],
});

async function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useColoniaLive(12), { wrapper });
}

describe('useColoniaLive', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    api.get.mockImplementation(async (path) =>
      path.endsWith('/live') ? tracking() : { id: 12, zone: { type: 'Polygon' } },
    );
  });

  it('loads the snapshot and the zone and subscribes to the colonia', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.live?.state).toBe('tracking'));
    await waitFor(() => expect(result.current.zone).toEqual({ type: 'Polygon' }));
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'colonia:subscribe',
      { coloniaId: 12 },
      expect.any(Function),
    );
  });

  it('moves the truck with truck:position and marks "Sin señal" with truck:status', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.live?.state).toBe('tracking'));

    await act(async () => mockHandlers['truck:position'](positionFor(3)));
    await waitFor(() => expect(result.current.live.eta.colonia.etaSeconds).toBe(300));
    expect(result.current.live.truck.progressM).toBe(400);

    await act(async () =>
      mockHandlers['truck:status']({ truckId: 7, displayStatus: 'no_signal' }),
    );
    await waitFor(() => expect(result.current.live.etaMayBeInaccurate).toBe(true));
  });

  it('fetches the snapshot again for an unknown route or an assignment change', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.live?.state).toBe('tracking'));
    const liveCalls = () => api.get.mock.calls.filter(([path]) => path.endsWith('/live')).length;
    const before = liveCalls();

    await act(async () => mockHandlers['truck:position'](positionFor(99)));
    await waitFor(() => expect(liveCalls()).toBe(before + 1));

    await act(async () => mockHandlers['assignment:changed']({ routeId: 3 }));
    await waitFor(() => expect(liveCalls()).toBe(before + 2));
  });

  it('unsubscribes when unmounted', async () => {
    const { result, unmount } = await setup();
    await waitFor(() => expect(result.current.live).toBeDefined());
    await unmount();
    expect(mockSocket.emit).toHaveBeenCalledWith('colonia:unsubscribe', { coloniaId: 12 });
    expect(mockSocket.off).toHaveBeenCalledWith('route:changed', expect.any(Function));
  });
});
