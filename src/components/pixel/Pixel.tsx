/**
 * Pixel button and tag for the /hall prototype (ClanHallPage). They carry the
 * class names from src/styles/pixel.css, not a styling API.
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function PixelButton({
  variant = 'default',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' }) {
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
}: {
  tone?: 'plain' | 'gold';
  className?: string;
  children?: ReactNode;
}) {
  const kind = tone === 'plain' ? '' : `px-tag--${tone}`;
  return <span className={`px-tag ${kind} ${className}`}>{children}</span>;
}
