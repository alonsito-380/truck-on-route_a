import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { useCurrentColonia } from '../hooks/useCurrentColonia';
import { useMyLocation } from '../hooks/useMyLocation';
import { api } from '../services/api';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(async () => true),
  enableNetworkProviderAsync: jest.fn(async () => {}),
  reverseGeocodeAsync: jest.fn(async () => [{ district: 'Centro', city: 'Huauchinango' }]),
}));
jest.mock('../services/api', () => ({ api: { get: jest.fn() } }));

const home = { id: 1, name: 'Centro' };
const here = { coords: { latitude: 19.4, longitude: -99.1 } };

describe('useCurrentColonia', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // The location is shared by the screens (one store): start every test from scratch.
    useMyLocation.setState({
      permission: 'checking',
      coords: null,
      colonia: null,
      match: null,
      locating: false,
      pending: null,
    });
    Location.getCurrentPositionAsync.mockResolvedValue(here);
  });

  it('with permission, shows the colonia where the citizen is', async () => {
    Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    api.get.mockResolvedValue({ colonia: { id: 2, name: 'Norte' } });
    const { result } = await renderHook(() => useCurrentColonia(home));
    await waitFor(() => expect(result.current.colonia?.source).toBe('location'));
    expect(result.current.colonia.id).toBe(2);
    expect(api.get).toHaveBeenCalledWith('/colonias/locate?lat=19.4&lng=-99.1');
  });

  it('outside every colonia or without signal, falls back to the home', async () => {
    Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    api.get.mockResolvedValue({ colonia: null });
    const { result } = await renderHook(() => useCurrentColonia(home));
    await waitFor(() => expect(result.current.colonia?.source).toBe('home'));

    Location.getCurrentPositionAsync.mockRejectedValue(new Error('timeout'));
    await act(() => result.current.recenterOnMe());
    expect(result.current.colonia).toMatchObject({ id: 1, source: 'home' });
    expect(result.current.locating).toBe(false);
  });

  it('before deciding, shows the home and can request the permission', async () => {
    Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    const { result } = await renderHook(() => useCurrentColonia(home));
    await waitFor(() => expect(result.current.permission).toBe('undetermined'));
    expect(result.current.colonia.source).toBe('home');

    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    api.get.mockResolvedValue({ colonia: { id: 2, name: 'Norte' } });
    await act(() => result.current.requestPermission());
    expect(result.current.colonia.source).toBe('location');
  });

  it('a denied request or "Ahora no" keeps the home', async () => {
    Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    const { result } = await renderHook(() => useCurrentColonia(home));
    await waitFor(() => expect(result.current.permission).toBe('undetermined'));

    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });
    await act(() => result.current.requestPermission());
    expect(result.current.permission).toBe('denied');
    await act(async () => result.current.declinePermission());
    expect(result.current.colonia.source).toBe('home');
  });

  it('without home or permission, the citizen has to pick a colonia', async () => {
    Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });
    const { result } = await renderHook(() => useCurrentColonia(null));
    await waitFor(() => expect(result.current.needsChoice).toBe(true));

    await act(async () => result.current.selectColonia({ id: 5, name: 'Sur', extra: true }));
    expect(result.current.colonia).toEqual({ id: 5, name: 'Sur', source: 'search' });
    expect(result.current.needsChoice).toBe(false);
  });

  it('keeps the position on the phone for the blue dot and shares it', async () => {
    Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    api.get.mockResolvedValue({ colonia: { id: 3, name: 'Sur' }, match: 'nearest' });
    const { result } = await renderHook(() => useCurrentColonia(home));
    await waitFor(() => expect(result.current.coords).toEqual({ lat: 19.4, lng: -99.1 }));
    expect(useMyLocation.getState()).toMatchObject({ colonia: { id: 3 }, match: 'nearest' });
  });
});
