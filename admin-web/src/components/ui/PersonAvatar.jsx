import { initials } from '../../utils/format';

// Soft colors in the brand's family; fixed light chips with dark text read in both themes.
const COLORS = [
  'bg-[#DDF3E4] text-[#0E3B20]',
  'bg-[#D4EEEC] text-[#0B3B38]',
  'bg-[#E8F1D6] text-[#33420F]',
  'bg-[#FFF0D6] text-[#5E3A00]',
  'bg-[#E3ECF7] text-[#18355C]',
];

const colorFor = (text = '') =>
  COLORS[[...text].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COLORS.length];

/** Round avatar with the initials of a person (same color every time for the same name). */
export function PersonAvatar({ name }) {
  return (
    <span
      aria-hidden
      className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${colorFor(name)}`}
    >
      {initials(name) || '?'}
    </span>
  );
}
