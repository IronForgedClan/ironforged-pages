/**
 * apiBaseFor: which API host each site host talks to (production, staging, local and previews).
 * isNonProductionSiteHost: which site hosts count as staging.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiBaseFor, isNonProductionSiteHost } from './api-config';

describe('apiBaseFor', () => {
  it('sends an apex or www site host to api.<domain>', () => {
    expect(apiBaseFor('ironforged.gg')).toBe('https://api.ironforged.gg');
    expect(apiBaseFor('ironforged.dev')).toBe('https://api.ironforged.dev');
    expect(apiBaseFor('www.ironforged.dev')).toBe('https://api.ironforged.dev');
  });

  it('sends a dev.<domain> site host to dev-api.<domain>', () => {
    expect(apiBaseFor('dev.ironforged.gg')).toBe('https://dev-api.ironforged.gg');
    expect(apiBaseFor('dev.ironforged.dev')).toBe('https://dev-api.ironforged.dev');
  });

  it('sends local and Pages preview hosts to the staging API', () => {
    expect(apiBaseFor('dev.ironforged-pages.pages.dev')).toBe('https://api.ironforged.dev');
    expect(apiBaseFor('ironforged-pages.pages.dev')).toBe('https://api.ironforged.dev');
    expect(apiBaseFor('localhost')).toBe('https://api.ironforged.dev');
    expect(apiBaseFor('127.0.0.1')).toBe('https://api.ironforged.dev');
  });

  it('ignores case', () => {
    expect(apiBaseFor('WWW.IronForged.dev')).toBe('https://api.ironforged.dev');
  });
});

describe('isNonProductionSiteHost', () => {
  afterEach(() => vi.unstubAllGlobals());

  const onHost = (hostname: string) => {
    vi.stubGlobal('location', { ...window.location, hostname });
    return isNonProductionSiteHost();
  };

  it('treats ironforged.dev as staging and ironforged.gg as production', () => {
    expect(onHost('ironforged.dev')).toBe(true);
    expect(onHost('www.ironforged.dev')).toBe(true);
    expect(onHost('ironforged.gg')).toBe(false);
    expect(onHost('www.ironforged.gg')).toBe(false);
  });
});
