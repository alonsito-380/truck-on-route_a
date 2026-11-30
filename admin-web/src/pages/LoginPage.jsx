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
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand to-brand-deep p-12 text-on-brand lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <img src={logoMark} alt="" className="size-12" />
          <span className="text-xl font-bold">Truck On Route</span>
        </div>
        <div className="flex max-w-md flex-col gap-4">
          <h2 className="text-4xl font-bold leading-tight">
            El camión de la basura, en tiempo real.
          </h2>
          <p className="text-lg text-on-brand/90">
            Monitorea la flota, organiza rutas y horarios y mantén informada a la ciudadanía de
            Huauchinango.
          </p>
          <ul className="mt-2 flex flex-col gap-2 text-on-brand/90">
            <li>✓ Ubicación GPS en vivo de cada camión</li>
            <li>✓ Rutas y colonias dibujadas sobre el mapa</li>
            <li>✓ Avisos de llegada para la ciudadanía</li>
          </ul>
        </div>
        <p className="text-sm text-on-brand/85">Servicio de Limpia · Huauchinango, Puebla</p>
        <svg
          aria-hidden
          viewBox="0 0 400 400"
          className="pointer-events-none absolute -bottom-24 -right-24 size-[420px] opacity-15"
        >
          <path
            d="M20 360c80-20 90-90 170-90s110-50 150-120"
            fill="none"
            stroke="currentColor"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray="2 30"
          />
          <circle cx="340" cy="120" r="34" fill="currentColor" />
        </svg>
      </aside>
      <main className="flex items-center justify-center p-4 sm:p-8">
        <div className="flex w-full max-w-md flex-col gap-6">
          <header className="flex flex-col items-center gap-2 text-center lg:items-start lg:text-left">
            <img src={logoMark} alt="" className="size-16 lg:hidden" />
            <h1 className="text-3xl font-bold">Bienvenido</h1>
            <p className="text-on-surface-variant">Entra al panel de administración.</p>
          </header>
          <form
            onSubmit={onSubmit}
            noValidate
            className="flex flex-col gap-4 rounded-card bg-surface p-6 shadow-[var(--shadow-card)]"
          >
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
          <p className="text-center text-sm text-on-surface-variant">
            <Link to="/privacidad" className="font-bold text-primary underline">
              Aviso de privacidad
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
