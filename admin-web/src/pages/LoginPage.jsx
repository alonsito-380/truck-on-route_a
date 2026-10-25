import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import logoMark from '../assets/logo-mark.svg';
import { Button } from '../components/ui/Button';
import { useSession } from '../hooks/useSession';

function Field({ id, label, error, ...inputProps }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`min-h-12 rounded-control bg-surface px-3 text-base ${
          error ? 'border-2 border-danger' : 'border border-outline'
        }`}
        {...inputProps}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default function LoginPage() {
  const { status, signIn } = useSession();
  const [form, setForm] = useState({ email: '', password: '' });
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  if (status === 'signedIn') return <Navigate to="/" replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setMessage(null);
    setLoading(true);
    try {
      await signIn(form.email.trim(), form.password);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  const update = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col gap-6">
        <header className="flex flex-col items-center gap-2 text-center">
          <img src={logoMark} alt="" className="size-20" />
          <h1 className="text-3xl font-bold text-primary">Truck On Route</h1>
          <p className="text-on-surface-variant">Panel del municipio</p>
        </header>
        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-col gap-4 rounded-card bg-surface p-6 shadow-sm"
        >
          <h2 className="text-xl font-bold">Inicia sesión</h2>
          <Field
            id="email"
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={update('email')}
          />
          <Field
            id="password"
            label="Contraseña"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={update('password')}
          />
          {message ? (
            <p role="alert" className="rounded-control bg-danger-container p-3 text-danger">
              {message}
            </p>
          ) : null}
          <Button type="submit" loading={loading}>
            Iniciar sesión
          </Button>
          <Link to="/recuperar" className="text-center font-bold text-primary underline">
            ¿Olvidaste tu contraseña?
          </Link>
        </form>
      </div>
    </main>
  );
}
