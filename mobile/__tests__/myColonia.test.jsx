import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import MyColoniaScreen from '../app/(citizen)/my-colonia';
import { useMyLocation } from '../hooks/useMyLocation';
import { useSessionStore } from '../hooks/useSessionStore';
import { api } from '../services/api';

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [{ id: 5, name: 'La Loma' }], isLoading: false }),
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('../services/api', () => ({ api: { put: jest.fn() } }));
jest.mock('../hooks/useSessionStore', () => ({ useSessionStore: jest.fn() }));

describe('Mi colonia', () => {
  let setUser;
  beforeEach(() => {
    setUser = jest.fn();
    useSessionStore.mockImplementation((selector) =>
      selector({ user: { fullName: 'Ana', address: null }, setUser }),
    );
    useMyLocation.setState({
      permission: 'granted',
      colonia: { id: 2, name: 'Centro' },
      match: 'inside',
      locating: false,
      init: jest.fn(),
    });
    api.put.mockResolvedValue({ address: { colonia: { id: 2, name: 'Centro' } } });
  });

  it('suggests the colonia where the citizen is and saves it with one tap', async () => {
    await render(<MyColoniaScreen />);
    expect(screen.getByText('Estás en Centro')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar como mi colonia' }));
    expect(api.put).toHaveBeenCalledWith('/me/colonia', { coloniaId: 2 });
    await waitFor(() => expect(setUser).toHaveBeenCalled());
    expect(screen.getByText('Guardamos Centro como tu colonia.')).toBeOnTheScreen();
  });

  it('also saves a colonia picked from the list', async () => {
    await render(<MyColoniaScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Elegir La Loma' }));
    expect(api.put).toHaveBeenCalledWith('/me/colonia', { coloniaId: 5 });
  });
});
