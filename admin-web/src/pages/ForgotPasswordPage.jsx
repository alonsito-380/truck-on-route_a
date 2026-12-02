import { useState } from 'react';
import { Link } from 'react-router';
import logoMark from '../assets/logo-mark.svg';
import { FormError, FormField } from '../components/FormField';
import { Button } from '../components/ui/Button';
import { api } from '../services/api';
import { passwordError } from '../utils/passwordRule';

/** Same flow as the app: email, then the 6-digit code and the new password (FR-004). */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState('email'); // 'email' | 'code' | 'done'
  const [form, setForm] = useState({ email: '', code: '', newPassword: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [weakPassword, setWeakPassword] = useState(null);
  const fields = error?.fields ?? {};
  const update = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  async function run(action) {
    setError(null);
    setLoading(true);
    try {
      await action();
    } catch (failure) {
      setError(failure);
    } finally {
      setLoading(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      await api.post('/auth/password/forgot', { email: form.email.trim() }, { auth: false });
      setStep('code');
    });

  const resetPassword = () =>
    run(async () => {
      await api.post(
        '/auth/password/reset',
        { email: form.email.trim(), code: form.code.trim(), newPassword: form.newPassword },
        { auth: false },
      );
      setStep('done');
    });

  function onSubmit(event) {
    event.preventDefault();
    if (step === 'email') sendCode();
    if (step === 'code') {
      // Same rule as the API and the app, so the mistake shows before sending.
      const weak = passwordError(form.newPassword);
      setWeakPassword(weak);
      if (!weak) resetPassword();
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col gap-6">
        <header className="flex flex-col items-center gap-2 text-center">
          <img src={logoMark} alt="" className="size-20" />
          <h1 className="text-3xl font-bold text-primary">Truck On Route</h1>
        </header>
        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-col gap-4 rounded-card bg-surface p-6 shadow-sm"
        >
          <h2 className="text-xl font-bold">Recuperar contraseña</h2>
          {step === 'email' ? (
            <>
              <p className="text-on-surface-variant">
                Escribe el correo de tu cuenta y te enviaremos un código de 6 dígitos.
              </p>
              <FormField
                id="forgot-email"
                label="Correo electrónico"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={update('email')}
                error={fields.email}
                required
              />
            </>
          ) : null}
          {step === 'code' ? (
            <>
              <p className="text-on-surface-variant">
                Si {form.email.trim()} tiene una cuenta, te llegará un código. Vence en 60 minutos.
              </p>
              <FormField
                id="forgot-code"
                label="Código"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={form.code}
                onChange={update('code')}
                error={fields.code}
                required
              />
              <FormField
                id="forgot-password"
                label="Nueva contraseña"
                type="password"
                autoComplete="new-password"
                hint="Al menos 8 caracteres, con una letra y un número."
                value={form.newPassword}
                onChange={update('newPassword')}
                error={weakPassword ?? fields.newPassword}
                required
              />
            </>
          ) : null}
          {step === 'done' ? (
            <p role="status">
              Listo, tu contraseña cambió y cerramos tus sesiones abiertas. Inicia sesión con la
              nueva contraseña.
            </p>
          ) : null}
          {error && !error.fields ? <FormError error={error} /> : null}
          {step === 'email' ? (
            <Button type="submit" loading={loading}>
              Enviar código
            </Button>
          ) : null}
          {step === 'code' ? (
            <>
              <Button type="submit" loading={loading}>
                Cambiar contraseña
              </Button>
              <Button variant="ghost" onClick={sendCode} disabled={loading}>
                Enviar otro código
              </Button>
            </>
          ) : null}
          <Link to="/login" className="text-center font-bold text-primary underline">
            {step === 'done' ? 'Iniciar sesión' : 'Volver a iniciar sesión'}
          </Link>
        </form>
      </div>
    </main>
  );
}
