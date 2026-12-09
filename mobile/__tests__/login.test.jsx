import { fireEvent, render, screen } from '@testing-library/react-native';
import LoginScreen from '../app/(auth)/login';
import { useSessionStore } from '../hooks/useSessionStore';

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: undefined, refetch: jest.fn() }),
}));
jest.mock('expo-router', () => ({ Link: ({ children }) => children }));
jest.mock('../hooks/useSessionStore', () => ({ useSessionStore: jest.fn() }));
jest.mock('../services/authStorage', () => ({
  getRememberedEmail: jest.fn(async () => null),
  setRememberedEmail: jest.fn(async () => {}),
}));

function withStore(state) {
  useSessionStore.mockImplementation((selector) => selector(state));
}

describe('LoginScreen (glass)', () => {
  it('shows the "session closed" notice once, lets the user close it and forgets it', async () => {
    const clearSignedOutReason = jest.fn();
    withStore({
      signIn: jest.fn(),
      signedOutReason: 'Tu sesión se cerró en este dispositivo.',
      clearSignedOutReason,
    });
    await render(<LoginScreen />);
    expect(screen.getByText('Tu sesión se cerró en este dispositivo.')).toBeOnTheScreen();
    expect(clearSignedOutReason).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByText('Tu sesión se cerró en este dispositivo.')).toBeNull();
  });

  it('shows the errors only after trying to send', async () => {
    const signIn = jest.fn();
    withStore({ signIn, signedOutReason: null, clearSignedOutReason: jest.fn() });
    await render(<LoginScreen />);
    expect(screen.getByText('Una ciudad más limpia')).toBeOnTheScreen();
    expect(screen.queryByText('Escribe un correo válido')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.getByText('Escribe un correo válido')).toBeOnTheScreen();
    expect(screen.getByText('Escribe tu contraseña')).toBeOnTheScreen();
    expect(signIn).not.toHaveBeenCalled();
  });
});
