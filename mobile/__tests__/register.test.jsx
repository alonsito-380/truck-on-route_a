import { fireEvent, render, screen } from '@testing-library/react-native';
import RegisterScreen from '../app/(auth)/register';
import { useSessionStore } from '../hooks/useSessionStore';
import { passwordError, validateRegister } from '../services/validation';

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
      password: 'La contraseña debe tener al menos un número',
    });
  });
});

describe('passwordError', () => {
  it.each([
    '12345678A',
    '12345678a',
    'ABCDEFG1',
    'Contraseña1',
    'ÑANDÚ2026',
    'árbol123',
    'pingüino7',
  ])('accepts %s (upper case, lower case and accented letters)', (password) => {
    expect(passwordError(password)).toBeNull();
  });

  it.each([
    ['1234567', 'La contraseña debe tener al menos 8 caracteres'],
    ['12345678', 'La contraseña debe tener al menos una letra'],
    ['ABCDEFGH', 'La contraseña debe tener al menos un número'],
  ])('rejects %s', (password, message) => {
    expect(passwordError(password)).toBe(message);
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

  it('shows the title with its accent', async () => {
    await render(<RegisterScreen />);
    expect(screen.getByText('Únete a Truck On Route')).toBeTruthy();
  });

  it('signs up with a password that has an upper-case letter', async () => {
    await fill();
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), '12345678A');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Acepto el aviso de privacidad' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(screen.queryByText(/al menos una letra/)).toBeNull();
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({ password: '12345678A', privacyVersion: '2026-10' }),
    );
  });

  it('asks to accept the privacy notice only after trying to send without it', async () => {
    await fill();
    expect(screen.queryByText(/Acepta el aviso de privacidad/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(register).not.toHaveBeenCalled();
    expect(
      screen.getByText('Acepta el aviso de privacidad para crear tu cuenta.'),
    ).toBeOnTheScreen();
  });

  it('opens the notice from the link inside the checkbox line', async () => {
    await render(<RegisterScreen />);
    expect(screen.getByRole('link', { name: 'Leer el aviso de privacidad' })).toBeOnTheScreen();
    expect(screen.getByText('Mín. 8, con letra y número')).toBeOnTheScreen();
  });

  it('signs up with the version of the notice that was accepted', async () => {
    await fill();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Acepto el aviso de privacidad' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(register).toHaveBeenCalledWith({ ...valid, privacyVersion: '2026-10' });
  });
});
