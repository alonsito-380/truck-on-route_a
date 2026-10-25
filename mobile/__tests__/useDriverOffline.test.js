import { act, renderHook, waitFor } from '@testing-library/react-native';
import NetInfo from '@react-native-community/netinfo';
import { api } from '../services/api';
import * as offlineStore from '../services/offlineStore';
import { syncReminders } from '../services/reminders';
import { useDriverOffline, useDriverOfflineSync } from '../hooks/useDriverOffline';

jest.mock('@react-native-community/netinfo', () => {
  const listeners = [];
  return {
    addEventListener: jest.fn((listener) => {
      listeners.push(listener);
      return () => listeners.splice(listeners.indexOf(listener), 1);
    }),
    emit: (state) => listeners.forEach((listener) => listener(state)),
  };
});
jest.mock('../services/api', () => ({ api: { get: jest.fn() } }));
jest.mock('../services/offlineStore', () => ({
  save: jest.fn(async () => {}),
  load: jest.fn(async () => null),
  clear: jest.fn(async () => {}),
}));
jest.mock('../services/reminders', () => ({ syncReminders: jest.fn(async () => 0) }));
jest.mock('../hooks/useSocket', () => ({ useSocket: () => ({ socket: null }) }));
jest.mock('../hooks/useSessionStore', () => ({
  useSessionStore: { getState: () => ({ user: { preferences: { remindersEnabled: true } } }) },
}));

const networkError = Object.assign(new Error('Sin conexión'), { code: 'NETWORK' });
const saved = { generatedAt: '2026-10-19T12:00:00Z', status: { status: 'active' } };
const fresh = { generatedAt: '2026-10-20T12:00:00Z', status: { status: 'inactive' } };

function useBoth() {
  useDriverOfflineSync();
  return useDriverOffline();
}

describe('useDriverOffline', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the saved bundle with stale: true when offline', async () => {
    api.get.mockRejectedValue(networkError);
    offlineStore.load.mockResolvedValue({ bundle: saved, updatedAt: '2026-10-19T12:00:00Z' });
    const { result, unmount } = await renderHook(useBoth);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.bundle).toEqual(saved);
    expect(result.current.stale).toBe(true);
    expect(syncReminders).not.toHaveBeenCalled();
    await unmount();
  });

  it('downloads, saves and reschedules the reminders when the connection comes back', async () => {
    api.get.mockRejectedValueOnce(networkError).mockResolvedValue(fresh);
    offlineStore.load.mockResolvedValue({ bundle: saved, updatedAt: '2026-10-19T12:00:00Z' });
    const { result, unmount } = await renderHook(useBoth);
    await waitFor(() => expect(result.current.stale).toBe(true));

    await act(async () => {
      NetInfo.emit({ isConnected: false });
      NetInfo.emit({ isConnected: true });
    });
    await waitFor(() => expect(result.current.stale).toBe(false));
    expect(result.current.bundle).toEqual(fresh);
    expect(offlineStore.save).toHaveBeenCalledWith(fresh);
    expect(syncReminders).toHaveBeenCalledWith(fresh, true);
    await unmount();
  });

  it('reports the error when offline with nothing saved', async () => {
    api.get.mockRejectedValue(networkError);
    offlineStore.load.mockResolvedValue(null);
    const { result, unmount } = await renderHook(useBoth);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.bundle).toBeNull();
    expect(result.current.error).toBe(networkError);
    await unmount();
  });
});
