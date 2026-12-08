/** Tests for the staging-only X-Preview-As storage and fetch wrapper. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URLS } from '@/lib/api-config';
import { clearPreviewAs, installPreviewFetch, readPreviewAs, writePreviewAs } from './previewAs';

describe('previewAs storage', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips write, read and clear', () => {
    expect(readPreviewAs()).toBeNull();
    writePreviewAs('logged-out');
    expect(readPreviewAs()).toBe('logged-out');
    clearPreviewAs();
    expect(readPreviewAs()).toBeNull();
  });
});

describe('installPreviewFetch', () => {
  const original = window.fetch;
  const underlying = vi.fn(async () => new Response('{}'));

  beforeEach(() => {
    localStorage.clear();
    underlying.mockClear();
    window.fetch = underlying as unknown as typeof fetch;
  });
  afterEach(() => {
    window.fetch = original;
  });

  /** Header the underlying fetch saw on its latest call. */
  const sentHeader = () => {
    const [input, init] = underlying.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit];
    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    new Headers(init?.headers).forEach((v, k) => headers.set(k, v));
    return headers.get('X-Preview-As');
  };

  it('adds the header to API requests and keeps existing headers', async () => {
    writePreviewAs('rank:staff');
    installPreviewFetch();
    await window.fetch(`${API_URLS.API}/clan/x`, { headers: { Authorization: 'Bearer t' } });
    const init = (underlying.mock.calls[0] as unknown as [unknown, RequestInit])[1];
    expect(sentHeader()).toBe('rank:staff');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer t');
  });

  it('leaves other hosts alone', async () => {
    writePreviewAs('rank:staff');
    installPreviewFetch();
    await window.fetch('https://example.com/a');
    expect(sentHeader()).toBeNull();
  });

  it('adds nothing when no value is stored', async () => {
    installPreviewFetch();
    await window.fetch(`${API_URLS.AUTH}/auth/me`);
    expect(sentHeader()).toBeNull();
  });

  it('handles Request inputs', async () => {
    writePreviewAs('logged-out');
    installPreviewFetch();
    await window.fetch(new Request(new URL(`${API_URLS.AUTH}/auth/me`, window.location.href)));
    expect(sentHeader()).toBe('logged-out');
  });

  it('wraps only once when installed twice', async () => {
    writePreviewAs('rank:staff');
    installPreviewFetch();
    const first = window.fetch;
    installPreviewFetch();
    expect(window.fetch).toBe(first);
    await window.fetch(`${API_URLS.API}/x`);
    expect(underlying).toHaveBeenCalledTimes(1);
  });
});
