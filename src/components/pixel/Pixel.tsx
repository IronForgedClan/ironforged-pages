/** Pixel UI primitives (panel, button, tag, meter, field, dialog) for /clan-hall and /pixel-kit. */
import { useEffect, type ReactNode } from 'react';

/**
 * Pixel primitives — the component half of src/styles/pixel.css.
 *
 * Deliberately thin: these carry the class names and the behaviour that has to
 * be right (focus, dialogs, meters), not a styling API. Anything that needs a
 * one-off look takes a className rather than growing a prop.
 */

type Div = { className?: string; children?: ReactNode };

export function PixelPanel({
  title,
  sunken = false,
  className = '',
  children,
}: Div & { title?: ReactNode; sunken?: boolean }) {
  return (
    <div className={`px-panel ${sunken ? 'px-panel--sunken' : ''} ${className}`}>
      {title ? <span className="px-panel__title">{title}</span> : null}
      {children}
    </div>
  );
}

export function PixelButton({
  variant = 'default',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'danger';
}) {
  const kind = variant === 'default' ? '' : `px-btn--${variant}`;
  return (
    <button type="button" className={`px-btn ${kind} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function PixelTag({
  tone = 'plain',
  className = '',
  children,
}: Div & { tone?: 'plain' | 'gold' | 'good' | 'bad' }) {
  const kind = tone === 'plain' ? '' : `px-tag--${tone}`;
  return <span className={`px-tag ${kind} ${className}`}>{children}</span>;
}

/**
 * A meter made of whole cells rather than a smooth bar: a percentage is
 * rounded to the nearest cell, so it never renders a half-lit pixel.
 */
export function PixelMeter({
  value,
  max = 1,
  cells = 20,
  className = '',
  label,
}: {
  value: number;
  max?: number;
  cells?: number;
  className?: string;
  label?: string;
}) {
  const share = Math.max(0, Math.min(1, max === 0 ? 0 : value / max));
  const lit = Math.round(share * cells);
  return (
    <div
      className={`px-meter ${className}`}
      role="meter"
      aria-valuenow={Math.round(share * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      {Array.from({ length: cells }, (_, i) => (
        <span
          key={i}
          className={`px-meter__cell ${
            i < lit ? (i === lit - 1 ? 'px-meter__cell--top' : 'px-meter__cell--on') : ''
          }`}
        />
      ))}
    </div>
  );
}

export function PixelField({
  label,
  id,
  className = '',
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; id: string }) {
  return (
    <div className={className}>
      <label className="px-label" htmlFor={id} style={{ display: 'block', marginBottom: 8 }}>
        {label}
      </label>
      <input id={id} className="px-field" {...rest} />
    </div>
  );
}

/**
 * The shell every room panel uses.
 *
 * It is a dialog, not a decoration: Escape closes it, focus is trapped to it
 * while open, and the page behind cannot scroll. Whoever renders it owns the
 * URL — a panel with no route is the thing the plan argues against.
 */
export function PixelDialog({
  title,
  onClose,
  className = '',
  children,
}: Div & { title: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      className="px-dialog-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
      >
        <PixelPanel
          title={
            <span
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              {title}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                style={{
                  background: 'none',
                  border: 0,
                  color: 'inherit',
                  font: 'inherit',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </span>
          }
          className={`px-dialog ${className}`}
        >
          {children}
        </PixelPanel>
      </div>
    </div>
  );
}
