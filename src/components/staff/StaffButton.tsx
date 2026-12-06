/** Stone button for staff pages, with primary / secondary / ghost / danger variants. */
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';
import { staffSurface } from './staffTheme';

type StaffButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variantClass: Record<StaffButtonVariant, string> = {
  primary:
    'bg-[var(--if-smolder-deep)] text-[var(--if-osrs-white)] hover:bg-[var(--if-smolder)] disabled:bg-[var(--if-button-lo)] disabled:text-[var(--if-text-dim)]',
  secondary: 'bg-[var(--if-button)] text-[var(--if-osrs-orange)] hover:bg-[var(--if-button-hi)]',
  ghost:
    'border-transparent bg-transparent text-[var(--if-text-muted)] hover:text-[var(--if-osrs-orange)] hover:underline',
  danger: 'bg-[var(--if-button)] text-[var(--if-quest-none)] hover:bg-[var(--if-button-hi)]',
};

interface StaffButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: StaffButtonVariant;
  size?: 'sm' | 'md';
  asChild?: boolean;
}

/**
 * A stone button, the same one the homepage uses: hard edge, pixel label,
 * bevel that inverts when pressed. No bracketed label: the game does not do that.
 */
export const StaffButton = forwardRef<HTMLButtonElement, StaffButtonProps>(function StaffButton(
  {
    className,
    variant = 'secondary',
    size = 'md',
    type = 'button',
    asChild = false,
    children,
    ...props
  },
  ref,
) {
  const Comp = asChild ? Slot : 'button';

  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type}
      className={cn(
        // `whitespace-nowrap` keeps the label on one line; `shrink-0` stops a flexible
        // sibling (a `w-full` input, a long title) from squeezing the button below that line and
        // wrapping it anyway. Rows holding several buttons must carry `flex-wrap` so the extra
        // width pushes buttons onto a second line instead of off the edge.
        'staff-btn inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap border',
        staffSurface.focusRing,
        size === 'sm' ? 'h-9 px-3' : 'h-10 px-4',
        variantClass[variant],
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
});
