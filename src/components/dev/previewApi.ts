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

/** Team checkboxes in the Build tab: header flag and its label. Flag names match the API's FLAG_ROLE. */
export const PREVIEW_TEAMS = [
  { flag: 'events', label: 'Events team' },
  { flag: 'pvm_mentor', label: 'PvM mentor team' },
  { flag: 'seasonal', label: 'Seasonal team' },
  { flag: 'discord', label: 'Discord team' },
  { flag: 'recruitment', label: 'Recruitment team' },
  { flag: 'web_admin', label: 'Web admin team' },
] as const;

/** Human label for a rank:<id>[;team=<slot>][;<flag>]... value, falling back to raw ids. */
export function describeRankValue(value: string, options: PreviewOptions | null): string {
  const [rank, ...flags] = value.slice('rank:'.length).split(';');
  const parts = [options?.ranks.find((r) => r.id === rank)?.label ?? rank];
  for (const flag of flags) {
    if (flag.startsWith('team=')) {
      const slot = flag.slice('team='.length);
      parts.push(`Team ${options?.teams.find((t) => String(t.slot) === slot)?.name ?? slot}`);
    } else {
      const team = PREVIEW_TEAMS.find((t) => t.flag === flag);
      if (team) parts.push(team.label);
    }
  }
  return parts.join(' · ');
}
