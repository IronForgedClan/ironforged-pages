/* eslint-disable react-refresh/only-export-components -- file exports nav components + long-press hook */
import { useCallback, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import type { NavLinkProps } from 'react-router-dom';

/** Delay before a touch-and-hold is treated as a long press (ms). */
const LONG_PRESS_MS = 400;
/** How long the label lingers after a long press is released (ms). */
const TOOLTIP_LINGER_MS = 1400;

/**
 * Drives a mobile long-press tooltip for compact icon-only nav items. Desktop
 * keeps the always-visible label, so this hook only manages the touch
 * interaction: it reveals the label on touch-and-hold and swallows the
 * subsequent click so a long press inspects the item instead of navigating.
 *
 * @returns Open state, touch handlers to spread onto the trigger, and a click
 *   guard that reports (and consumes) a long press so callers can skip nav.
 */
export function useLongPressTooltip() {
  const [open, setOpen] = useState(false);
  const pressTimerRef = useRef<number | undefined>(undefined);
  const lingerTimerRef = useRef<number | undefined>(undefined);
  const longFiredRef = useRef(false);
  const touchActiveRef = useRef(false);

  const clearPressTimer = useCallback(() => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = undefined;
    }
  }, []);

  const onTouchStart = useCallback(() => {
    longFiredRef.current = false;
    touchActiveRef.current = true;
    clearPressTimer();
    if (lingerTimerRef.current) window.clearTimeout(lingerTimerRef.current);
    pressTimerRef.current = window.setTimeout(() => {
      longFiredRef.current = true;
      setOpen(true);
    }, LONG_PRESS_MS);
  }, [clearPressTimer]);

  const endTouch = useCallback(() => {
    clearPressTimer();
    touchActiveRef.current = false;
    // Let a revealed label linger briefly so it stays readable after release.
    if (longFiredRef.current) {
      lingerTimerRef.current = window.setTimeout(() => setOpen(false), TOOLTIP_LINGER_MS);
    } else {
      setOpen(false);
    }
  }, [clearPressTimer]);

  const onContextMenu = useCallback((event: React.MouseEvent) => {
    // Suppress the OS long-press menu / selection on touch, but leave the
    // desktop right-click menu (e.g. "open link in new tab") intact.
    if (touchActiveRef.current) event.preventDefault();
  }, []);

  /**
   * Reports whether the current click stems from a long press and, if so,
   * cancels it. Pass through a link's `onClick` (react-router honors
   * preventDefault) or gate a button's handler on the boolean result.
   */
  const guardClick = useCallback((event?: React.MouseEvent) => {
    if (longFiredRef.current) {
      event?.preventDefault();
      longFiredRef.current = false;
      return true;
    }
    return false;
  }, []);

  return {
    open,
    touchHandlers: { onTouchStart, onTouchEnd: endTouch, onTouchCancel: endTouch, onContextMenu },
    guardClick,
  };
}

/**
 * Floating label shown only on mobile (desktop renders the inline label). Uses
 * opacity so it never affects layout and can sit above adjacent content.
 *
 * @param props.label - Page name to display.
 * @param props.open - Whether the tooltip is currently visible.
 * @returns The tooltip bubble element.
 */
function NavTooltipBubble({ label, open }: { label: string; open: boolean }) {
  return (
    <span
      role="tooltip"
      aria-hidden={!open}
      className={`pointer-events-none absolute left-1/2 top-full z-50 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#5c4037] bg-[#0e0e0e] px-2 py-1 text-xs font-medium text-stone-100 shadow-lg transition-opacity duration-150 sm:hidden ${
        open ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {label}
    </span>
  );
}

/**
 * Router nav link that collapses to an icon on mobile and reveals its label on
 * long press, while showing the full label inline on desktop.
 *
 * @param props.to - Route path.
 * @param props.label - Page name (inline on desktop, tooltip on mobile).
 * @param props.Icon - Icon component.
 * @param props.className - NavLink className (string or isActive builder).
 * @param props.chip - When true, wraps the icon in the `.nav-icon-chip` frame.
 * @returns The nav link element.
 */
export function IconNavLink({
  to,
  label,
  Icon,
  className,
  chip = false,
  end = false,
}: {
  to: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  className: NavLinkProps['className'];
  chip?: boolean;
  /** When true, only match this path exactly (needed for `/staff` home). */
  end?: boolean;
}) {
  const { open, touchHandlers, guardClick } = useLongPressTooltip();
  return (
    <NavLink
      to={to}
      end={end}
      title={label}
      className={className}
      onClick={guardClick}
      {...touchHandlers}
    >
      {chip ? (
        <span className="nav-icon-chip">
          <Icon className="h-4 w-4" />
        </span>
      ) : (
        <Icon className="h-4 w-4" />
      )}
      <span className="hidden sm:inline">{label}</span>
      <NavTooltipBubble label={label} open={open} />
    </NavLink>
  );
}

/**
 * Button variant of {@link IconNavLink} for nav triggers that navigate
 * imperatively (e.g. section selectors) rather than being router links.
 *
 * @param props.label - Section name (inline on desktop, tooltip on mobile).
 * @param props.Icon - Icon component.
 * @param props.onClick - Click handler, skipped when a long press is consumed.
 * @param props.disabled - Whether the button is disabled.
 * @param props.className - Button className string.
 * @param props.chip - When true, wraps the icon in the `.nav-icon-chip` frame.
 * @returns The nav button element.
 */
export function IconNavButton({
  label,
  Icon,
  onClick,
  disabled = false,
  className,
  chip = true,
}: {
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  disabled?: boolean;
  className: string;
  chip?: boolean;
}) {
  const { open, touchHandlers, guardClick } = useLongPressTooltip();
  return (
    <button
      type="button"
      title={label}
      disabled={disabled}
      className={className}
      onClick={(event) => {
        if (guardClick(event)) return;
        onClick();
      }}
      {...touchHandlers}
    >
      {chip ? (
        <span className="nav-icon-chip">
          <Icon className="h-4 w-4" />
        </span>
      ) : (
        <Icon className="h-4 w-4" />
      )}
      <span className="hidden sm:inline">{label}</span>
      <NavTooltipBubble label={label} open={open} />
    </button>
  );
}
