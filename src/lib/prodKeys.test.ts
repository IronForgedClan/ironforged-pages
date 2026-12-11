/** The prod sign-in that staging's API clients page uses to manage production keys. */
import { afterEach, describe, expect, it } from 'vitest';
import { captureProdKeysToken, prodKeysToken } from './prodKeys';

afterEach(() => sessionStorage.clear());

describe('captureProdKeysToken', () => {
  it('takes the token only when the prod_keys marker is there', () => {
    expect(captureProdKeysToken(new URLSearchParams('auth_token=staging'))).toBe(false);
    expect(prodKeysToken()).toBeNull();
    expect(captureProdKeysToken(new URLSearchParams('prod_keys=1&auth_token=prod'))).toBe(true);
    expect(prodKeysToken()).toBe('prod');
  });
});
