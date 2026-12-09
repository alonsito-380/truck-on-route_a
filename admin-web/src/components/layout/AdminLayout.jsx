import { useEffect, useState } from 'react';
import {
  MdAltRoute,
  MdCalendarMonth,
  MdClose,
  MdDashboard,
  MdHelpOutline,
  MdHistory,
  MdLocalShipping,
  MdLogout,
  MdMenu,
  MdPeople,
  MdPersonPin,
  MdSettings,
  MdTravelExplore,
} from 'react-icons/md';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import logoMark from '../../assets/logo-mark.svg';
import { useBranding } from '../../hooks/useBranding';
import { useSession } from '../../hooks/useSession';
import { ThemeSwitch } from '../ui/ThemeSwitch';

const MENU = [
  {
    group: 'Operación',
    items: [
      { to: '/', label: 'Inicio', icon: MdDashboard, end: true },
      { to: '/camiones', label: 'Camiones', icon: MdLocalShipping },
      { to: '/choferes', label: 'Choferes', icon: MdPersonPin },
      { to: '/rutas', label: 'Rutas', icon: MdAltRoute },
      { to: '/horarios', label: 'Horarios', icon: MdCalendarMonth },
      { to: '/colonias', label: 'Colonias', icon: MdTravelExplore },
    ],
  },
  {
    group: 'Ciudadanía',
    items: [
      { to: '/usuarios', label: 'Usuarios', icon: MdPeople },
      { to: '/ayuda', label: 'Ayuda', icon: MdHelpOutline },
    ],
  },
  {
    group: 'Sistema',
    items: [
      { to: '/auditoria', label: 'Auditoría', icon: MdHistory },
      { to: '/configuracion', label: 'Configuración', icon: MdSettings },
    ],
  },
];

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

function Brand() {
  const { cityName } = useBranding();
  return (
    <Link to="/" className="flex items-center gap-3 rounded-control px-2 py-1">
      <img src={logoMark} alt="" className="size-11 rounded-xl ring-2 ring-white/30" />
      <span className="flex flex-col leading-tight">
        <span className="text-lg font-bold text-on-brand">Truck On Route</span>
        <span className="text-xs font-bold uppercase tracking-wide text-on-brand/80">
          {cityName}
        </span>
      </span>
    </Link>
  );
}

function Navigation({ onNavigate }) {
  return (
    <nav aria-label="Menú principal" className="flex flex-col gap-5">
      {MENU.map(({ group, items }) => (
        <div key={group} className="flex flex-col gap-1">
          <p className="px-3 text-xs font-bold uppercase tracking-wider text-on-brand/70">
            {group}
          </p>
          <ul className="flex flex-col gap-0.5">
            {items.map(({ to, label, icon: IconComponent, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group flex min-h-11 items-center gap-3 rounded-full px-3 font-bold transition-colors motion-reduce:transition-none ${
                      isActive
                        ? 'bg-white text-brand shadow-[var(--shadow-card)]'
                        : 'text-on-brand/85 hover:bg-white/10 hover:text-on-brand'
                    }`
                  }
                >
                  <IconComponent aria-hidden className="size-5 shrink-0" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * Panel frame: side menu grouped by area (a drawer below 1024 px), top bar with the theme
 * switch and the admin's name, and a footer with the privacy notice link.
 */
export function AdminLayout() {
  const { user, signOut } = useSession();
  const { cityName } = useBranding();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (event) => event.key === 'Escape' && setDrawerOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Forest green sidebar, as in the app's brand. */}
      <aside className="sticky top-0 hidden h-screen w-68 shrink-0 flex-col gap-6 overflow-y-auto bg-gradient-to-b from-brand to-brand-deep p-4 lg:flex">
        <Brand />
        <Navigation />
      </aside>

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú"
        >
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative flex h-full w-72 flex-col gap-6 overflow-y-auto bg-gradient-to-b from-brand to-brand-deep p-4 shadow-[var(--shadow-raised)]">
            <div className="flex items-center justify-between">
              <Brand />
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={() => setDrawerOpen(false)}
                className="flex size-11 items-center justify-center rounded-full text-on-brand hover:bg-white/10"
              >
                <MdClose aria-hidden className="size-6" />
              </button>
            </div>
            <Navigation key={location.pathname} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      ) : null}

      {/* min-w-0 lets wide tables scroll inside their own box instead of widening the page. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-divider bg-surface/90 px-4 py-2.5 backdrop-blur lg:px-6">
          <button
            type="button"
            aria-label="Abrir menú"
            onClick={() => setDrawerOpen(true)}
            className="flex size-11 items-center justify-center rounded-control hover:bg-surface-variant lg:hidden"
          >
            <MdMenu aria-hidden className="size-6" />
          </button>
          <div className="flex-1" />
          <ThemeSwitch />
          <div className="flex items-center gap-2 rounded-full bg-surface-variant py-1 pl-1 pr-3">
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-on-primary"
            >
              {initials(user?.fullName)}
            </span>
            <span className="hidden max-w-48 truncate text-sm font-bold sm:inline">
              {user?.fullName}
            </span>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="flex min-h-11 items-center gap-2 rounded-control px-3 font-bold text-primary hover:bg-surface-variant"
          >
            <MdLogout aria-hidden className="size-5" />
            <span className="hidden sm:inline">Cerrar sesión</span>
          </button>
        </header>
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-divider px-4 py-3 text-sm text-on-surface-variant lg:px-6">
          <span>
            © {new Date().getFullYear()} Truck On Route · Servicio de Limpia de {cityName}
          </span>
          <Link to="/privacidad" className="font-bold text-primary underline">
            Aviso de privacidad
          </Link>
        </footer>
      </div>
    </div>
  );
}
