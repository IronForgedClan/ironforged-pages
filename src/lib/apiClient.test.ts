/** Tests for the shared gateway fetch helpers in apiClient.ts: bearer headers and the 401 retry. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetchWithAuthFallback, authHeaders, jsonAuthHeaders } from './apiClient';

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('authHeaders / jsonAuthHeaders', () => {
  it('send no bearer when no staging token is stored', () => {
    expect(authHeaders()).toEqual({});
    expect(jsonAuthHeaders()).toEqual({ 'Content-Type': 'application/json' });
  });

  it('add the stored staging token as a bearer', () => {
    localStorage.setItem('staging_auth_token', 'tok');
    expect(authHeaders()).toEqual({ Authorization: 'Bearer tok' });
    expect(Object.entries(jsonAuthHeaders())).toEqual([
      ['Content-Type', 'application/json'],
      ['Authorization', 'Bearer tok'],
    ]);
  });
});

describe('apiFetchWithAuthFallback', () => {
  it('retries cookie-only once on 401 and drops the stale token when that works', async () => {
    localStorage.setItem('staging_auth_token', 'stale');
    // The helper reuses one headers object across both calls, so snapshot each call's headers.
    const seen: Record<string, string>[] = [];
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      seen.push({ ...(init.headers as Record<string, string>) });
      return new Response(null, { status: seen.length === 1 ? 401 : 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await apiFetchWithAuthFallback(
      '/x',
      { method: 'POST' },
      {
        'Content-Type': 'application/json',
      },
    );

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(seen).toEqual([
      { 'Content-Type': 'application/json', Authorization: 'Bearer stale' },
      { 'Content-Type': 'application/json' },
    ]);
    expect(localStorage.getItem('staging_auth_token')).toBeNull();
  });
});
