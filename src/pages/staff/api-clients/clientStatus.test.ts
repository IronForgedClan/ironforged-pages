/** clientStatus: revoked beats expiry; 14 days is the warning window. */
import { describe, expect, it } from 'vitest';
import { clientStatus } from './clientStatus';

const now = new Date('2026-12-09T12:00:00.000Z');
const at = (ms: number) => new Date(now.getTime() + ms).toISOString();
const DAY = 24 * 60 * 60 * 1000;

describe('clientStatus', () => {
  it('is expired one second after expiry', () => {
    expect(clientStatus({ revoked_at: null, expires_at: at(-1000) }, now).kind).toBe('expired');
  });
  it('is expiring in 13 days and active in 15', () => {
    const in13 = clientStatus({ revoked_at: null, expires_at: at(13 * DAY) }, now);
    expect(in13.kind).toBe('expiring');
    expect(in13.label).toMatch(/^Expires /);
    expect(clientStatus({ revoked_at: null, expires_at: at(15 * DAY) }, now).kind).toBe('active');
  });
  it('has no expiry when expires_at is null', () => {
    expect(clientStatus({ revoked_at: null, expires_at: null }, now)).toEqual({
      kind: 'no-expiry',
      label: 'No expiry',
    });
  });
  it('lets revoked win over everything', () => {
    expect(clientStatus({ revoked_at: at(-DAY), expires_at: at(-DAY) }, now)).toEqual({
      kind: 'revoked',
      label: 'Revoked',
    });
    expect(clientStatus({ revoked_at: at(-DAY), expires_at: null }, now).kind).toBe('revoked');
  });
});
