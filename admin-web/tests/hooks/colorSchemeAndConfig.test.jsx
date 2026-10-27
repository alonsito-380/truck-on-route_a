import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/services/api', () => ({ api: { get: vi.fn() } }));

const { api } = await import('../../src/services/api');
const { useColorScheme } = await import('../../src/hooks/useColorScheme');
const { usePublicConfig } = await import('../../src/hooks/usePublicConfig');

function mockMatchMedia(matches) {
  const listeners = new Set();
  const media = {
    get matches() {
      return matches;
    },
    addEventListener: vi.fn((_, fn) => listeners.add(fn)),
    removeEventListener: vi.fn((_, fn) => listeners.delete(fn)),
  };
  window.matchMedia = vi.fn(() => media);
  return {
    media,
    change(value) {
      matches = value;
      listeners.forEach((fn) => fn());
    },
  };
}

afterEach(cleanup);

describe('useColorScheme', () => {
  it('follows the system theme and its changes', () => {
    const system = mockMatchMedia(false);
    const { result, unmount } = renderHook(() => useColorScheme());
    expect(result.current).toBe('light');

    act(() => system.change(true));
    expect(result.current).toBe('dark');

    unmount();
    expect(system.media.removeEventListener).toHaveBeenCalled();
  });
});

describe('usePublicConfig', () => {
  it('loads the public config without the session', async () => {
    api.get.mockResolvedValue({ mapStyleUrl: 'https://tiles.example/style.json' });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => usePublicConfig(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(api.get).toHaveBeenCalledWith('/config/public', { auth: false });
  });
});
