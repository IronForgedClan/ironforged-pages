/** Staging-only helpers shared by the preview panel and banner: the options/members calls. */
import { API_URLS } from '@/lib/api-config';

export interface PreviewOptions {
  ranks: { id: string; label: string }[];
  teams: { slot: number; name: string }[];
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URLS.AUTH}${path}`, { credentials: 'include' });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

export const fetchPreviewOptions = () => getJson<PreviewOptions>('/auth/preview/options');

export const fetchPreviewMembers = (q: string) =>
  getJson<{ discord_id: string; rsn: string }[]>(
    `/auth/preview/members?q=${encodeURIComponent(q)}`,
  );

/** Human label for a rank:<id>[;team=<slot>][;events] value, falling back to raw ids. */
export function describeRankValue(value: string, options: PreviewOptions | null): string {
  const [rank, ...flags] = value.slice('rank:'.length).split(';');
  const parts = [options?.ranks.find((r) => r.id === rank)?.label ?? rank];
  for (const flag of flags) {
    if (flag.startsWith('team=')) {
      const slot = flag.slice('team='.length);
      parts.push(`Team ${options?.teams.find((t) => String(t.slot) === slot)?.name ?? slot}`);
    } else if (flag === 'events') parts.push('Events team');
  }
  return parts.join(' · ');
}

/** Reserves page space (CSS var read by App.tsx's layout) for a fixed preview element while mounted. */
export function reserveSpace(variable: '--preview-top' | '--preview-bottom', size: string) {
  document.documentElement.style.setProperty(variable, size);
  return () => void document.documentElement.style.removeProperty(variable);
}
