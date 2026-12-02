import { useState } from 'react';
import { FormError, FormField } from '../FormField';
import { Button } from '../ui/Button';
import { passwordError } from '../../utils/passwordRule';

/** New administrator: name, phone, email and an initial password the admin hands over. */
export function AdminForm({ onSubmit, onCancel, saving, error }) {
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [weakPassword, setWeakPassword] = useState(null);
  const fields = error?.fields ?? {};
  const update = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  function submit(event) {
    event.preventDefault();
    // Same rule as the API and the app, so the mistake shows before sending.
    const weak = passwordError(form.password);
    setWeakPassword(weak);
    if (weak) return;
    const body = {
      role: 'admin',
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
    };
    if (form.phone.trim()) body.phone = form.phone.trim();
    onSubmit(body);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField
        id="admin-name"
        label="Nombre completo"
        value={form.fullName}
        onChange={update('fullName')}
        error={fields.fullName}
        autoComplete="off"
        required
      />
      <FormField
        id="admin-phone"
        label="Teléfono"
        type="tel"
        value={form.phone}
        onChange={update('phone')}
        error={fields.phone}
      />
      <FormField
        id="admin-email"
        label="Correo electrónico"
        type="email"
        value={form.email}
        onChange={update('email')}
        error={fields.email}
        autoComplete="off"
        required
      />
      <div className="flex flex-col items-start gap-1">
        <div className="w-full">
          <FormField
            id="admin-password"
            label="Contraseña inicial"
            type={showPassword ? 'text' : 'password'}
            hint="Al menos 8 caracteres, con una letra y un número."
            value={form.password}
            onChange={update('password')}
            error={weakPassword ?? fields.password}
            autoComplete="new-password"
            required
          />
        </div>
        <Button
          variant="ghost"
          onClick={() => setShowPassword((s) => !s)}
          aria-pressed={showPassword}
          aria-controls="admin-password"
        >
          {showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        </Button>
      </div>
      {error && !error.fields ? <FormError error={error} /> : null}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" loading={saving}>
          Crear administrador
        </Button>
      </div>
    </form>
  );
}
