import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const handlers = {};
const socket = {
  on: vi.fn((event, fn) => {
    handlers[event] = fn;
  }),
  off: vi.fn(),
};

vi.mock('../../src/services/socket', () => ({ getSocket: () => socket }));
vi.mock('../../src/services/api', () => ({ api: { get: vi.fn() } }));

const { api } = await import('../../src/services/api');
const { useMonitorTrucks } = await import('../../src/hooks/useMonitorTrucks');

const snapshot = () => [
  {
    id: 7,
    economicNumber: 'ECO-7',
    displayStatus: 'on_route',
    position: { lat: 19.4, lng: -99.1, receivedAt: '2026-10-24T10:00:00.000Z' },
    route: { id: 3, name: 'Ruta 3' },
  },
  { id: 8, economicNumber: 'ECO-8', displayStatus: 'idle', position: null, route: null },
];

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useMonitorTrucks(), { wrapper });
}

describe('useMonitorTrucks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue(snapshot());
  });
  afterEach(cleanup);

  it('loads the snapshot and listens to the monitor events', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(api.get).toHaveBeenCalledWith('/admin/monitor/trucks');
    expect(Object.keys(handlers)).toEqual(
      expect.arrayContaining(['truck:position', 'truck:status', 'assignment:changed']),
    );
  });

  it('applies truck:position to the truck it belongs to', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    act(() =>
      handlers['truck:position']({
        truckId: 8,
        displayStatus: 'on_route',
        position: { lat: 19.5, lng: -99.2, recordedAt: '2026-10-24T10:05:00.000Z' },
      }),
    );
    await waitFor(() =>
      expect(result.current.data.find((t) => t.id === 8).displayStatus).toBe('on_route'),
    );
    const truck = result.current.data.find((t) => t.id === 8);
    expect(truck.position).toMatchObject({ lat: 19.5, lng: -99.2 });
    expect(result.current.data.find((t) => t.id === 7).position.lat).toBe(19.4);
  });

  it('applies truck:status and keeps the position', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    act(() =>
      handlers['truck:status']({
        truckId: 7,
        displayStatus: 'no_signal',
        lastReceivedAt: '2026-10-24T10:00:00.000Z',
      }),
    );
    await waitFor(() =>
      expect(result.current.data.find((t) => t.id === 7).displayStatus).toBe('no_signal'),
    );
    const truck = result.current.data.find((t) => t.id === 7);
    expect(truck.position.lat).toBe(19.4);
  });

  it('reloads the snapshot on assignment:changed', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    api.get.mockResolvedValue([{ ...snapshot()[1], route: { id: 4, name: 'Ruta 4' } }]);
    await act(async () => handlers['assignment:changed']({ routeId: 4, action: 'assigned' }));
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.data[0].route.name).toBe('Ruta 4');
  });

  it('stops listening when unmounted', async () => {
    const { result, unmount } = setup();
    await waitFor(() => expect(result.current.data).toBeDefined());
    unmount();
    expect(socket.off).toHaveBeenCalledWith('truck:position', handlers['truck:position']);
  });
});
