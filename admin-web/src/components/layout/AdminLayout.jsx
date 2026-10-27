import {
  MdAltRoute,
  MdCalendarMonth,
  MdHelpOutline,
  MdHistory,
  MdLocalShipping,
  MdLogout,
  MdMap,
  MdPeople,
  MdPersonPin,
  MdSettings,
  MdTravelExplore,
} from 'react-icons/md';
import { NavLink, Outlet } from 'react-router';
import logoMark from '../../assets/logo-mark.svg';
import { useSession } from '../../hooks/useSession';
import { Button } from '../ui/Button';

const MENU = [
  { to: '/', label: 'Monitoreo', icon: MdMap, end: true },
  { to: '/camiones', label: 'Camiones', icon: MdLocalShipping },
  { to: '/choferes', label: 'Choferes', icon: MdPersonPin },
  { to: '/colonias', label: 'Colonias', icon: MdTravelExplore },
  { to: '/rutas', label: 'Rutas', icon: MdAltRoute },
  { to: '/horarios', label: 'Horarios', icon: MdCalendarMonth },
  { to: '/usuarios', label: 'Usuarios', icon: MdPeople },
  { to: '/ayuda', label: 'Ayuda', icon: MdHelpOutline },
  { to: '/auditoria', label: 'Auditoría', icon: MdHistory },
  { to: '/configuracion', label: 'Configuración', icon: MdSettings },
];

/** Fixed side menu with the brand, top bar with the admin's name and Cerrar sesión. */
export function AdminLayout() {
  const { user, signOut } = useSession();
  return (
    <div className="flex min-h-screen min-w-[1280px]">
      <aside className="flex w-64 shrink-0 flex-col gap-6 border-r border-divider bg-surface p-4">
        <div className="flex items-center gap-3 px-2">
          <img src={logoMark} alt="" className="size-10" />
          <span className="text-lg font-bold text-primary">Truck On Route</span>
        </div>
        <nav aria-label="Menú principal">
          <ul className="flex flex-col gap-1">
            {MENU.map(({ to, label, icon: IconComponent, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-control px-3 font-bold ${
                      isActive
                        ? 'bg-primary-container text-on-primary-container'
                        : 'text-on-surface-variant hover:bg-surface-variant'
                    }`
                  }
                >
                  <IconComponent aria-hidden className="size-6" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      {/* min-w-0 lets wide tables scroll inside their own box instead of widening the page. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-4 border-b border-divider bg-surface px-6 py-3">
          <span className="text-on-surface-variant">{user?.fullName}</span>
          <Button variant="ghost" icon={MdLogout} onClick={signOut}>
            Cerrar sesión
          </Button>
        </header>
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
