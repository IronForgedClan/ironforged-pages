/** Coloured RBAC role badge. Used by the staff users table and manage modal. */
import { cn } from '@/lib/utils';
import { getRoleBadgeStyle } from './staffTheme';

interface StaffRoleBadgeProps {
  roleId: string;
  roleName: string;
  className?: string;
}

/**
 * Console status lamp for roles — square, no soft pills.
 */
export function StaffRoleBadge({ roleId, roleName, className }: StaffRoleBadgeProps) {
  const style = getRoleBadgeStyle(roleId);
  return (
    <span className={cn('staff-stamp', style.className, className)} title={roleName}>
      <span className="inline-block h-1.5 w-1.5 bg-current" aria-hidden />
      {style.label || roleName}
    </span>
  );
}

interface StaffStatusBadgeProps {
  banned: boolean;
  slag?: boolean;
}

/**
 * Active / banned lamp on the ops console.
 */
export function StaffStatusBadge({ banned, slag }: StaffStatusBadgeProps) {
  if (banned || slag) {
    return (
      <span className="staff-stamp border-[#f07178] text-[#f07178]">
        <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[#f07178]" aria-hidden />
        {slag && !banned ? 'Slag' : 'Banned'}
      </span>
    );
  }
  return (
    <span className="staff-stamp border-[#3dba7a] text-[#3dba7a]">
      <span className="inline-block h-1.5 w-1.5 bg-[#3dba7a]" aria-hidden />
      Active
    </span>
  );
}
