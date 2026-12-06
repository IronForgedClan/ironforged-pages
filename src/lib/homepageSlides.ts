/**
 * Homepage slider photos from ironforged-services (`/clan/homepage-slides`). Events Team brigadier+ manage them from
 * Staff → Events → Event Photos.
 */
import { API_URLS } from '@/lib/api-config';
import type { Slide } from '@/data/homepage.mock';
import { apiFetchWithAuthFallback } from '@/lib/apiClient';

export type HomepageSlide = {
  id: string;
  image_url: string;
  caption: string | null;
  /** Staff list only. */
  hidden?: boolean;
  position?: number;
  r2_key?: string | null;
};

const BASE = '/clan/homepage-slides';

/** Visible photos in slider order (public, no login). */
export async function fetchHomepageSlides(): Promise<HomepageSlide[]> {
  const res = await fetch(`${API_URLS.API}${BASE}`);
  if (!res.ok) throw new Error(`slides ${res.status}`);
  const body = await res.json();
  return Array.isArray(body?.slides) ? body.slides : [];
}

/** API rows as slider slides; alt text follows the caption. */
export function toSlides(list: HomepageSlide[]): Slide[] {
  return list.map((s) => ({
    id: s.id,
    imageUrl: s.image_url,
    caption: s.caption ?? undefined,
    alt: s.caption
      ? `Iron Forged clan members: ${s.caption.toLowerCase()}`
      : 'Iron Forged clan photo',
  }));
}

/* ---- staff (Events Team brigadier+) ---------------------------------------------------- */

async function staffRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetchWithAuthFallback(`${BASE}${path}`, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `Request failed (${res.status})`);
  return body as T;
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/** Every photo, hidden ones included, in slider order. */
export const fetchAllSlides = async (): Promise<HomepageSlide[]> =>
  (await staffRequest<{ slides: HomepageSlide[] }>('/all')).slides;

/** Uploads one photo as sent (no resizing); it's appended at the end. */
export async function uploadSlide(file: File, caption: string): Promise<HomepageSlide> {
  const form = new FormData();
  form.append('file', file);
  form.append('caption', caption);
  return (await staffRequest<{ slide: HomepageSlide }>('', { method: 'POST', body: form })).slide;
}

export const updateSlide = async (
  id: string,
  patch: { caption?: string; hidden?: boolean },
): Promise<HomepageSlide> =>
  (
    await staffRequest<{ slide: HomepageSlide }>(
      `/${encodeURIComponent(id)}`,
      jsonInit('PATCH', patch),
    )
  ).slide;

export const reorderSlides = async (ids: string[]): Promise<void> => {
  await staffRequest('/order', jsonInit('PUT', { ids }));
};

export const deleteSlide = async (id: string): Promise<void> => {
  await staffRequest(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

/** The same limits the API enforces, checked before uploading. @returns A reason, or null when fine. */
export function photoProblem(file: File): string | null {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    return 'must be PNG, JPG or WebP';
  if (file.size > 10 * 1024 * 1024) return 'is over 10 MB';
  return null;
}
