import { MdBrightnessAuto, MdDarkMode, MdLightMode } from 'react-icons/md';
import { setThemePreference, useThemePreference } from '../../hooks/useColorScheme';

const OPTIONS = [
  { value: 'light', label: 'Tema claro', icon: MdLightMode },
  { value: 'dark', label: 'Tema oscuro', icon: MdDarkMode },
  { value: 'system', label: 'Tema del sistema', icon: MdBrightnessAuto },
];

/** Claro / Oscuro / Sistema, saved in this browser. */
export function ThemeSwitch() {
  const preference = useThemePreference();
  return (
    <div
      role="group"
      aria-label="Tema"
      className="flex gap-0.5 rounded-full bg-surface-variant p-1"
    >
      {OPTIONS.map(({ value, label, icon: IconComponent }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onClick={() => setThemePreference(value)}
            className={`flex size-9 items-center justify-center rounded-full transition-colors motion-reduce:transition-none ${
              active
                ? 'bg-surface text-primary shadow-[var(--shadow-card)]'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <IconComponent aria-hidden className="size-5" />
          </button>
        );
      })}
    </div>
  );
}
