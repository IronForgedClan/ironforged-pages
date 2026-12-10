/** Stone panel, button, link, Choose Option menu and dialog: the chrome the whole site theme is built from. */
import { forwardRef, useEffect, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';

/** Panel, button and the Choose Option menu — the chrome the whole theme sits in. */

export function StonePanel({
  as: Tag = 'div',
  variant = 'stone',
  className = '',
  children,
  ...rest
}: {
  as?: 'div' | 'section' | 'header' | 'footer' | 'aside';
  variant?: 'stone' | 'well' | 'chat';
  className?: string;
  children?: ReactNode;
} & React.HTMLAttributes<HTMLElement>) {
  const kind = variant === 'stone' ? '' : `if-panel--${variant}`;
  return (
    <Tag className={`if-panel ${kind} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

type ButtonProps = {
  variant?: 'default' | 'primary';
  pressed?: boolean;
  className?: string;
  children?: ReactNode;
};

export const StoneButton = forwardRef<
  HTMLButtonElement,
  ButtonProps & React.ButtonHTMLAttributes<HTMLButtonElement>
>(function StoneButton({ variant = 'default', pressed, className = '', children, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={`if-btn ${variant === 'primary' ? 'if-btn--primary' : ''} ${className}`}
      data-pressed={pressed ? 'true' : undefined}
      {...rest}
    >
      {children}
    </button>
  );
});

export function StoneLink({
  variant = 'default',
  className = '',
  children,
  ...rest
}: ButtonProps & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const cls = `if-btn ${variant === 'primary' ? 'if-btn--primary' : ''} ${className}`;
  const href = rest.href ?? '';

  // An in-site path goes through the router; a full page load on every nav
  // click would throw away the app's state and re-download the bundle.
  if (href.startsWith('/')) {
    const anchorProps = { ...rest };
    delete anchorProps.href;
    return (
      <Link to={href} className={cls} {...anchorProps}>
        {children}
      </Link>
    );
  }

  return (
    <a className={cls} {...rest}>
      {children}
    </a>
  );
}

/**
 * What a menu option points at. The colour follows the kind, not the option,
 * so a new option only has to say what sort of thing its target is.
 */
export type MenuTargetKind = 'page' | 'community' | 'self' | 'item';

const TARGET_COLOUR: Record<MenuTargetKind, string> = {
  page: 'var(--if-osrs-cyan)',
  community: 'var(--if-osrs-yellow)',
  self: 'var(--if-osrs-white)',
  /** Reserved for item-based options; nothing uses it yet. */
  item: 'var(--if-menu-item)',
};

export type MenuItem = {
  verb: string;
  /** Omitted for a verb-only row such as Logout or Cancel. */
  target?: string;
  targetKind?: MenuTargetKind;
  /** Trailing words that are not part of the target, so they stay verb-coloured. */
  suffix?: string;
  href?: string;
  onSelect?: () => void;
  disabled?: boolean;
};

/**
 * The game's Choose Option menu. Appears instantly, no animation — that is
 * what makes it read as the client rather than as a web dropdown.
 */
export function ChooseOptionMenu({
  open,
  anchorRect,
  items,
  onClose,
}: {
  open: boolean;
  anchorRect: DOMRect | null;
  items: MenuItem[];
  onClose: () => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    // focus the first item, and let arrows walk the list
    const rows = listRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    rows?.[0]?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const all = Array.from(rows ?? []);
      const here = all.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'ArrowDown' ? here + 1 : here - 1;
      all[(next + all.length) % all.length]?.focus();
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rows: MenuItem[] = [...items, { verb: 'Cancel', onSelect: onClose }];
  const top = (anchorRect?.bottom ?? 0) + window.scrollY + 4;
  const right = Math.max(8, window.innerWidth - (anchorRect?.right ?? window.innerWidth));

  return (
    <>
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, zIndex: 60 }}
        aria-hidden="true"
      />
      <div
        ref={listRef}
        role="menu"
        aria-label="Menu"
        className="if-menu"
        style={{ position: 'absolute', top, right, zIndex: 61 }}
      >
        <div className="if-menu__head">Choose Option</div>
        <div className="if-menu__list">
          {rows.map((item, i) => {
            const label = [item.verb, item.target, item.suffix].filter(Boolean).join(' ');
            const inner = (
              <>
                <span style={{ color: 'var(--if-menu-verb)' }}>{item.verb}</span>
                {item.target ? (
                  <span style={{ color: TARGET_COLOUR[item.targetKind ?? 'page'] }}>
                    {' '}
                    {item.target}
                  </span>
                ) : null}
                {item.suffix ? (
                  <span style={{ color: 'var(--if-menu-verb)' }}> {item.suffix}</span>
                ) : null}
              </>
            );

            if (item.href && !item.disabled) {
              return (
                <a
                  key={i}
                  role="menuitem"
                  href={item.href}
                  className="if-menu__row"
                  target={item.href.startsWith('http') ? '_blank' : undefined}
                  rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  onClick={onClose}
                >
                  {inner}
                </a>
              );
            }

            return (
              <button
                key={i}
                type="button"
                role="menuitem"
                className="if-menu__row"
                aria-disabled={item.disabled || undefined}
                aria-label={label}
                onClick={() => {
                  if (item.disabled) return;
                  item.onSelect?.();
                  onClose();
                }}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

/* ---- dialog shell ------------------------------------------------------- */

/** Open dialogs, innermost last, so Escape only closes the one on top. */
const stack: symbol[] = [];

/**
 * A centred stone dialog: Escape and the backdrop close it, Tab stays inside it, focus moves to the
 * close button on open and returns to whatever opened it.
 */
export function StoneDialog({
  title,
  onClose,
  className,
  children,
}: {
  title: string;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const idRef = useRef<symbol>(Symbol('dialog'));

  useEffect(() => {
    const id = idRef.current;
    stack.push(id);
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== id) return;
      if (e.key === 'Tab') {
        // Keep Tab inside the dialog: wrap from the last control to the first and back.
        const items = closeRef.current
          ?.closest('[role="dialog"]')
          ?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input, select, textarea',
          );
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const at = document.activeElement;
        if (e.shiftKey && at === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && at === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
      // The calendar and an event opened from it are both mounted; without
      // this, one Escape would close both.
      if (e.key !== 'Escape') return;
      e.preventDefault();
      onClose();
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const at = stack.indexOf(id);
      if (at >= 0) stack.splice(at, 1);
    };
  }, [onClose]);

  // Portalled to the themed shell: inside <main> (a z-0 stacking context) the
  // header and footer painted over the dialog's title bar and Close button.
  return createPortal(
    <div className="if-dialog__scrim" onClick={onClose}>
      <StonePanel
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`if-dialog ${className ?? ''}`}
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
      >
        <header className="if-dialog__head">
          <h2 id={titleId} className="if-title if-dialog__title">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="if-btn if-dialog__close"
            aria-label="Close"
            onClick={onClose}
          >
            ✕
          </button>
        </header>
        <div className="if-dialog__body">{children}</div>
      </StonePanel>
    </div>,
    document.querySelector('.if-theme') ?? document.body,
  );
}
