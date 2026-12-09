import { act, render, screen } from '@testing-library/react-native';
import { AppSplash } from '../components/brand/AppSplash';
import { SPLASH_FINISH_MS, SPLASH_MIN_MS, splashProgress } from '../constants/splash';

describe('splashProgress', () => {
  it('counts smoothly from 0 to 99 during SPLASH_MIN_MS', () => {
    expect(SPLASH_MIN_MS).toBe(3000);
    expect(splashProgress(0, false)).toBe(0);
    const values = [500, 1000, 1500, 2000, 2500, 2999].map((ms) => splashProgress(ms, false));
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values.every((value) => value > 0 && value < 100)).toBe(true);
  });

  it('waits at 99 % until the session and configuration are ready, never before 3 s', () => {
    expect(splashProgress(1000, true)).toBeLessThan(100);
    expect(splashProgress(3000, false)).toBe(99);
    expect(splashProgress(60000, false)).toBe(99);
    expect(splashProgress(3000, true)).toBe(100);
  });
});

describe('AppSplash', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows the percentage and ends only after 3 s and once ready', async () => {
    const onDone = jest.fn();
    const view = await render(<AppSplash ready={false} onDone={onDone} />);
    expect(screen.getByText('Cargando…')).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(1500));
    expect(screen.getByText(/^\d+%$/)).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(4000));
    expect(screen.getByText('99%')).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();

    await view.rerender(<AppSplash ready onDone={onDone} />);
    await act(async () => jest.advanceTimersByTime(100));
    expect(screen.getByText('100%')).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(SPLASH_FINISH_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('does not end before 3 s even when everything loaded at once', async () => {
    const onDone = jest.fn();
    await render(<AppSplash ready onDone={onDone} />);
    await act(async () => jest.advanceTimersByTime(2500));
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(1000));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
