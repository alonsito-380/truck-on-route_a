import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminForm } from '../../src/components/users/AdminForm';
import { DriverForm } from '../../src/components/drivers/DriverForm';
import { PASSWORD_MESSAGES, passwordError } from '../../src/utils/passwordRule';

afterEach(cleanup);

describe('passwordError (same rule as the API and the app)', () => {
  it.each([
    '12345678A',
    '12345678a',
    'ABCDEFG1',
    'Contraseña1',
    'ÑANDÚ2026',
    'árbol123',
    'pingüino7',
  ])('accepts %s', (password) => {
    expect(passwordError(password)).toBeNull();
  });

  it.each([
    ['1234567', PASSWORD_MESSAGES.min],
    ['12345678', PASSWORD_MESSAGES.letter],
    ['ABCDEFGH', PASSWORD_MESSAGES.digit],
  ])('rejects %s', (password, message) => {
    expect(passwordError(password)).toBe(message);
  });
});

function fillAdmin(password) {
  fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana' } });
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'a@b.mx' } });
  fireEvent.change(screen.getByLabelText('Contraseña inicial'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear administrador' }));
}

describe('panel forms', () => {
  it('creates an administrator with an upper-case password', () => {
    const onSubmit = vi.fn();
    render(<AdminForm onSubmit={onSubmit} onCancel={vi.fn()} />);
    fillAdmin('12345678A');
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ password: '12345678A' }));
  });

  it('explains a password without letters before sending', () => {
    const onSubmit = vi.fn();
    render(<AdminForm onSubmit={onSubmit} onCancel={vi.fn()} />);
    fillAdmin('12345678');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(PASSWORD_MESSAGES.letter)).toBeTruthy();
  });

  it('creates a driver with an accented password', () => {
    const onSubmit = vi.fn();
    render(<DriverForm onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Luis' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'l@b.mx' } });
    fireEvent.change(screen.getByLabelText('Contraseña inicial'), {
      target: { value: 'Camión2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar chofer' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ password: 'Camión2026' }));
  });
});
