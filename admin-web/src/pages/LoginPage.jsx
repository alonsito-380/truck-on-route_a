import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { MdArrowForward, MdLock, MdMail } from 'react-icons/md';
import cityPhoto from '../assets/city-background.jpg';
import logo from '../assets/logo.png';
import { Button } from '../components/ui/Button';
import { useBranding } from '../hooks/useBranding';
import { useSession } from '../hooks/useSession';

function Field({ id, label, icon: FieldIcon, error, ...inputProps }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-primary-container text-primary">
          <FieldIcon aria-hidden className="size-5" />
        </span>
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`min-h-12 w-full rounded-full bg-surface-variant/60 pl-12 pr-4 text-base ${
            error ? 'border-2 border-danger' : 'border border-divider'
          }`}
          {...inputProps}
        />
      </div>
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
  const branding = useBranding();
  const tagline = branding.appTagline?.trim();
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
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden p-4">
      {/* Photo of the city (CITY_BACKGROUND_URL or the one bundled), under a green veil. */}
      <img
        src={branding.cityBackgroundUrl ?? cityPhoto}
        alt=""
        className="absolute inset-0 size-full object-cover"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-brand-deep/30 via-brand/45 to-brand-deep/85"
      />
      <svg
        aria-hidden
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full"
      >
        <path
          d="M0 40C80 0 160 70 260 40C320 22 360 18 400 30V120H0Z"
          fill="#b9e6c6"
          opacity=".8"
        />
        <path d="M0 70C90 30 170 100 270 66C330 46 370 52 400 60V120H0Z" fill="#3e9b5a" />
        <path d="M0 96C100 70 190 118 290 92C340 80 375 84 400 90V120H0Z" fill="#14532d" />
      </svg>

      {/* Compact: the whole card fits a 1366×768 laptop without scrolling, centered vertically. */}
      <main className="relative flex w-full max-w-md flex-col gap-3 rounded-[32px] bg-surface px-6 py-5 shadow-[var(--shadow-raised)] sm:px-8">
        <header className="flex flex-col items-center gap-0.5 text-center">
          <img src={logo} alt="Truck On Route" className="w-28" />
          {tagline ? <p className="font-bold italic text-primary">{tagline}</p> : null}
          <h1 className="mt-1 text-2xl font-bold">Iniciar sesión</h1>
          <p className="text-sm text-on-surface-variant">
            Panel de administración del servicio de limpia de {branding.cityName}.
          </p>
        </header>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          <Field
            id="email"
            label="Correo electrónico"
            icon={MdMail}
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={update('email')}
          />
          <Field
            id="password"
            label="Contraseña"
            icon={MdLock}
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
          <Button type="submit" loading={loading} iconRight={MdArrowForward}>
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
      </main>
    </div>
  );
}
