/** Segmented toggle for staff pages: one pressed option, hard-edged, 44px tall. */
import { staffSurface } from './staffTheme';

interface StaffSegmentedProps<T extends string> {
  value: T;
  /** `danger` styles the option's pressed state red, for production. */
  options: Array<{ value: T; label: string; danger?: boolean }>;
  onChange: (next: T) => void;
  label: string;
  /** Locks the group, e.g. while a write is in flight. */
  disabled?: boolean;
}

/** Radio-like button group; each button carries `aria-pressed`. */
export function StaffSegmented<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled = false,
}: StaffSegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex border border-[#5c4037]">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={value === opt.value}
          disabled={disabled}
          onClick={() => onChange(opt.value)}
          className={`staff-mono min-h-[44px] flex-1 px-3 text-xs disabled:opacity-60 font-bold uppercase tracking-wide sm:flex-none ${staffSurface.focusRing} ${
            value !== opt.value
              ? 'bg-[#0e0c0a] text-[#b9a89a] hover:text-[#f3e8df]'
              : opt.danger
                ? 'bg-[#b3261e] text-[#f3e8df]'
                : 'bg-[#e24f12]/80 text-[#f3e8df]'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
