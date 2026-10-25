import { fireEvent, render, screen } from '@testing-library/react-native';
import RegisterScreen from '../app/(auth)/register';
import { useSessionStore } from '../hooks/useSessionStore';
import { validateRegister } from '../services/validation';

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: { version: '2026-10', text: 'Aviso' }, refetch: jest.fn() }),
}));
jest.mock('expo-router', () => ({ Link: ({ children }) => children }));
jest.mock('../hooks/useSessionStore', () => ({ useSessionStore: jest.fn() }));

const valid = {
  fullName: 'Ana López',
  phone: '55 1234 5678',
  email: 'ana@correo.mx',
  password: 'Clave1234',
};

describe('validateRegister', () => {
  it('accepts valid data', () => {
    expect(validateRegister(valid)).toEqual({});
    expect(validateRegister({ ...valid, phone: '+52 55 1234 5678' })).toEqual({});
  });

  it('explains each mistake in Spanish', () => {
    expect(
      validateRegister({ fullName: ' ', phone: '123', email: 'ana', password: 'abcdefgh' }),
    ).toEqual({
      fullName: 'Escribe tu nombre',
      phone: 'Escribe un teléfono de 10 dígitos',
      email: 'Escribe un correo válido',
      password: 'La contraseña debe tener al menos una letra y un número',
    });
  });
});

describe('RegisterScreen', () => {
  let register;

  beforeEach(() => {
    register = jest.fn().mockResolvedValue({});
    useSessionStore.mockImplementation((selector) => selector({ register }));
  });

  async function fill() {
    await render(<RegisterScreen />);
    await fireEvent.changeText(screen.getByLabelText('Nombre completo'), valid.fullName);
    await fireEvent.changeText(screen.getByLabelText('Teléfono'), valid.phone);
    await fireEvent.changeText(screen.getByLabelText('Correo electrónico'), valid.email);
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), valid.password);
  }

  it('keeps Crear cuenta disabled until the privacy notice is accepted', async () => {
    await fill();
    const button = screen.getByRole('button', { name: 'Crear cuenta' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(register).not.toHaveBeenCalled();
  });

  it('signs up with the version of the notice that was accepted', async () => {
    await fill();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Acepto el aviso de privacidad' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(register).toHaveBeenCalledWith({ ...valid, privacyVersion: '2026-10' });
  });
});
