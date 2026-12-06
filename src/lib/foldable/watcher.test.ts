/**
 * foldable/watcher: classifying on start, acting on settled sizes, remembering switches, override
 * changes and stop.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FOLDABLE_KEY, OVERRIDE_KEY, startFoldWatcher, type FoldWindow } from './watcher';
import type { FoldState } from './classify';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

function fakeWindow(width: number, height: number) {
  const target = new EventTarget();
  const root = {
    attrs: {} as Record<string, string>,
    setAttribute(k: string, v: string) {
      this.attrs[k] = v;
    },
  };
  const win = Object.assign(target, {
    innerWidth: width,
    innerHeight: height,
    matchMedia: (q: string) => ({ matches: q === '(pointer: coarse)' }),
    navigator: {} as FoldWindow['navigator'],
    localStorage: new MemoryStorage(),
    document: { documentElement: root },
  });
  const resize = (w: number, h: number) => {
    win.innerWidth = w;
    win.innerHeight = h;
    win.dispatchEvent(new Event('resize'));
  };
  return { win: win as unknown as FoldWindow & { localStorage: MemoryStorage }, root, resize };
}

describe('startFoldWatcher', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('classifies straight away and writes the data attributes', () => {
    const { win, root } = fakeWindow(951, 585);
    const states: FoldState[] = [];
    const stop = startFoldWatcher(win, (s) => states.push(s));
    expect(states[states.length - 1]).toMatchObject({ display: 'inner', confidence: 'shape' });
    expect(root.attrs).toMatchObject({
      'data-fold-display': 'inner',
      'data-fold-posture': 'unknown',
      'data-width-class': 'expanded',
    });
    stop();
  });

  it('acts only on settled sizes, and remembers a display switch for later visits', () => {
    const { win, resize } = fakeWindow(382, 580);
    const states: FoldState[] = [];
    const stop = startFoldWatcher(win, (s) => states.push(s));
    expect(states[states.length - 1]?.display).toBe('none');

    resize(457, 498); // mid-fold transient
    resize(669, 867);
    expect(states).toHaveLength(1);
    vi.advanceTimersByTime(200);
    expect(states[states.length - 1]).toMatchObject({ display: 'inner', confidence: 'observed' });
    expect(win.localStorage.getItem(FOLDABLE_KEY)).not.toBeNull();

    resize(382, 580);
    vi.advanceTimersByTime(200);
    expect(states[states.length - 1]).toMatchObject({ display: 'outer', confidence: 'observed' });
    stop();
  });

  it('does not mark a rotating phone as foldable', () => {
    const { win, resize } = fakeWindow(390, 844);
    const stop = startFoldWatcher(win, () => {});
    resize(844, 390);
    vi.advanceTimersByTime(200);
    expect(win.localStorage.getItem(FOLDABLE_KEY)).toBeNull();
    stop();
  });

  it('re-reads the override when it changes', () => {
    const { win } = fakeWindow(951, 585);
    const states: FoldState[] = [];
    const stop = startFoldWatcher(win, (s) => states.push(s));
    win.localStorage.setItem(OVERRIDE_KEY, 'off');
    win.dispatchEvent(new Event('if:fold-override'));
    vi.advanceTimersByTime(200);
    expect(states[states.length - 1]).toMatchObject({ display: 'none', confidence: 'override' });
    stop();
  });

  it('stops listening when stopped', () => {
    const { win, resize } = fakeWindow(382, 580);
    const states: FoldState[] = [];
    startFoldWatcher(win, (s) => states.push(s))();
    resize(669, 867);
    vi.advanceTimersByTime(200);
    expect(states).toHaveLength(1);
  });
});
