/** Shared className helper (`cn`) for the staff and ui components. */

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges class values into a single className string, resolving Tailwind conflicts.
 *
 * `clsx` flattens conditional/array/object class inputs; `twMerge` then dedupes
 * conflicting Tailwind utilities so the last one wins (e.g. `px-2 px-4` → `px-4`).
 *
 * @param inputs - Any mix of strings, arrays, or conditional class objects.
 * @returns The merged, conflict-resolved className string.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
