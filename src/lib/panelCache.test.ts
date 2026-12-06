/** panelCache useCached: a key change never shows the previous key's data while loading. */

import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useCached } from '@/lib/panelCache';

describe('useCached', () => {
  it('never shows the previous key while the next one loads', async () => {
    let release: (v: string) => void = () => {};
    const fetchers: Record<string, () => Promise<string>> = {
      'test:a': () => Promise.resolve('A'),
      'test:b': () => new Promise<string>((r) => (release = r)),
    };

    const { result, rerender } = renderHook(({ k }) => useCached(k, fetchers[k]), {
      initialProps: { k: 'test:a' },
    });
    await waitFor(() => expect(result.current.value).toBe('A'));

    rerender({ k: 'test:b' });
    expect(result.current.value).toBeUndefined();
    expect(result.current.loading).toBe(true);

    release('B');
    await waitFor(() => expect(result.current.value).toBe('B'));
  });
});
