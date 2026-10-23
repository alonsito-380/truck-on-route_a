import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppButton } from '../components/ui/AppButton';
import { StatusBadge } from '../components/ui/StatusBadge';
import { TextField } from '../components/ui/TextField';

describe('TextField', () => {
  it('shows the label above the input and the error below', async () => {
    await render(<TextField label="Correo electrónico" error="Escribe un correo válido" />);
    expect(screen.getByText('Correo electrónico')).toBeOnTheScreen();
    expect(screen.getByText('Escribe un correo válido')).toBeOnTheScreen();
    expect(screen.getByLabelText('Correo electrónico')).toBeOnTheScreen();
  });

  it('lets the user show and hide a password', async () => {
    await render(<TextField label="Contraseña" secure />);
    const input = screen.getByLabelText('Contraseña');
    expect(input.props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(false);
  });
});

describe('AppButton', () => {
  it('calls onPress when enabled', async () => {
    const onPress = jest.fn();
    await render(<AppButton label="Guardar cambios" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<AppButton label="Guardar cambios" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('StatusBadge', () => {
  it.each([
    ['on_route', 'En ruta'],
    ['no_signal', 'Sin señal'],
    ['out_of_service', 'Fuera de servicio'],
    ['active', 'Activo'],
    ['inactive', 'Inactivo'],
  ])('shows a text for %s, not only a color', async (status, text) => {
    await render(<StatusBadge status={status} />);
    expect(screen.getByText(text)).toBeOnTheScreen();
  });

  it('adds the detail after the status', async () => {
    await render(<StatusBadge status="no_signal" detail="hace 6 min" />);
    expect(screen.getByText('Sin señal · hace 6 min')).toBeOnTheScreen();
  });
});
