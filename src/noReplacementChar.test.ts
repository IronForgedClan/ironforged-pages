/** Guard: a mangled non-ASCII write leaves U+FFFD in source; fail if any src file has one. */
import { describe, expect, it } from 'vitest';

const files = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const BAD = String.fromCharCode(0xfffd);

describe('source encoding', () => {
  it('has no U+FFFD replacement characters', () => {
    const bad = Object.entries(files)
      .filter(([, text]) => text.includes(BAD))
      .map(([name]) => name);
    expect(bad).toEqual([]);
  });
});
