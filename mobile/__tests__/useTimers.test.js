import { act, renderHook } from '@testing-library/react-native';
import { colorScheme } from 'nativewind';
import { useThemeColors, useThemePreference } from '../hooks/useThemePreference';
import { useDebouncedValue, useNow, useThrottledValue } from '../hooks/useTimers';
import tokens from '../theme/tokens';

let mockActive = 'light';
jest.mock('nativewind', () => ({
  colorScheme: { set: jest.fn() },
  useColorScheme: () => ({ colorScheme: mockActive }),
}));

describe('timers', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('useNow refreshes on its interval', async () => {
    const { result, unmount } = await renderHook(() => useNow(1000));
    const first = result.current;
    await act(async () => jest.advanceTimersByTime(1000));
    expect(result.current).not.toBe(first);
    await unmount();
  });

  it('useDebouncedValue waits until the value stops changing', async () => {
    const { result, rerender, unmount } = await renderHook(
      ({ value }) => useDebouncedValue(value, 300),
      { initialProps: { value: 'a' } },
    );
    await rerender({ value: 'ab' });
    await act(async () => jest.advanceTimersByTime(200));
    expect(result.current).toBe('a');
    await act(async () => jest.advanceTimersByTime(100));
    expect(result.current).toBe('ab');
    await unmount();
  });

  it('useThrottledValue changes at most once per interval', async () => {
    const { result, rerender, unmount } = await renderHook(
      ({ value }) => useThrottledValue(value, 60000),
      { initialProps: { value: '10 min' } },
    );
    await rerender({ value: '9 min' });
    await act(async () => jest.advanceTimersByTime(0));
    expect(result.current).toBe('9 min');

    await rerender({ value: '8 min' });
    await act(async () => jest.advanceTimersByTime(30000));
    expect(result.current).toBe('9 min');
    await act(async () => jest.advanceTimersByTime(30000));
    expect(result.current).toBe('8 min');
    await unmount();
  });
});

describe('useThemePreference', () => {
  it('stores the preference and applies it to NativeWind', () => {
    useThemePreference.getState().setPreference('dark');
    expect(useThemePreference.getState().preference).toBe('dark');
    expect(colorScheme.set).toHaveBeenCalledWith('dark');
  });

  it('useThemeColors returns the tokens of the active theme', async () => {
    mockActive = 'dark';
    const dark = await renderHook(useThemeColors);
    expect(dark.result.current).toBe(tokens.dark);
    mockActive = 'light';
    const light = await renderHook(useThemeColors);
    expect(light.result.current).toBe(tokens.light);
  });
});
