/** displayText: coercing strings, arrays, error objects and empty values into one display line. */

import { describe, expect, it } from 'vitest';
import { displayText } from './displayText';

describe('displayText', () => {
  it('returns strings as-is', () => {
    expect(displayText('hello')).toBe('hello');
  });

  it('joins arrays instead of painting bracket junk', () => {
    expect(displayText(['clear'])).toBe('clear');
    expect(displayText(['a', 'b'])).toBe('a · b');
  });

  it('prefers message/error fields on objects', () => {
    expect(displayText({ error: 'nope' })).toBe('nope');
    expect(displayText({ message: 'boom' })).toBe('boom');
  });

  it('uses fallback for empty values', () => {
    expect(displayText(null, 'n/a')).toBe('n/a');
    expect(displayText([], 'n/a')).toBe('n/a');
  });
});
