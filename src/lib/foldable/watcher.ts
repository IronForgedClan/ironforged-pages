/**
 * Browser glue for ./classify: listens for size, orientation and posture changes, waits for the size to
 * settle, remembers a seen display switch in localStorage, and writes data-fold-display / data-fold-posture /
 * data-width-class on <html> for CSS. `useFoldable()` reads the same state in React.
 */
import {
  classify,
  isDisplaySwitch,
  type FoldOverride,
  type FoldState,
  type Reading,
} from './classify';
import { keepPlace } from './keepPlace';

/** Set once this browser has been seen moving between a foldable's displays. */
export const FOLDABLE_KEY = 'if:foldable';
/** The owner's Auto / On / Off switch. */
export const OVERRIDE_KEY = 'if:fold-override';
/** Fired on window when the override changes, so the watcher re-reads it. */
export const OVERRIDE_EVENT = 'if:fold-override';
/** Sizes seen mid-fold (e.g. 457 wide on the iPhone Duo) last well under this. */
const SETTLE_MS = 200;

type PostureTarget = EventTarget & { type?: string };

/** The slice of `window` the watcher uses; tests hand in a fake. */
export type FoldWindow = EventTarget & {
  innerWidth: number;
  innerHeight: number;
  matchMedia: (q: string) => { matches: boolean };
  navigator: { devicePosture?: PostureTarget };
  viewport?: { segments?: unknown[] | null };
  visualViewport?: EventTarget | null;
  localStorage: Pick<Storage, 'getItem' | 'setItem'>;
  document: {
    documentElement: { setAttribute: (k: string, v: string) => void };
    elementFromPoint?: (x: number, y: number) => Element | null;
  };
};

// Storage can throw (private mode, blocked site data); the fold layout must still work without it.
function get(win: FoldWindow, key: string): string | null {
  try {
    return win.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function put(win: FoldWindow, key: string, value: string): void {
  try {
    win.localStorage.setItem(key, value);
  } catch {
    /* not persisted; this visit still works */
  }
}

/** @returns The saved override, defaulting to auto. */
export function readOverride(win: FoldWindow): FoldOverride {
  const v = get(win, OVERRIDE_KEY);
  return v === 'on' || v === 'off' ? v : 'auto';
}

/** Saves the override and tells a running watcher to apply it. */
export function setFoldOverride(
  value: FoldOverride,
  win: FoldWindow = window as unknown as FoldWindow,
): void {
  put(win, OVERRIDE_KEY, value);
  win.dispatchEvent(new Event(OVERRIDE_EVENT));
}

/**
 * Starts watching and calls `onState` with the first state immediately, then after each settled change.
 *
 * @returns A function that stops watching.
 */
export function startFoldWatcher(win: FoldWindow, onState: (s: FoldState) => void): () => void {
  let prev: Reading | null = null;
  let applied: FoldState['display'] | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const evaluate = (): void => {
    const reading: Reading = {
      width: win.innerWidth,
      height: win.innerHeight,
      coarse: win.matchMedia('(pointer: coarse)').matches,
    };
    if (prev && isDisplaySwitch(prev, reading)) put(win, FOLDABLE_KEY, String(Date.now()));
    prev = reading;
    const type = win.navigator.devicePosture?.type;
    const segs = win.viewport?.segments;
    const state = classify({
      ...reading,
      posture: type === 'folded' || type === 'continuous' ? type : null,
      segments: Array.isArray(segs) ? segs.length : null,
      override: readOverride(win),
      knownFoldable: get(win, FOLDABLE_KEY) !== null,
    });
    const root = win.document.documentElement;
    const apply = (): void => {
      root.setAttribute('data-fold-display', state.display);
      root.setAttribute('data-fold-posture', state.posture);
      root.setAttribute('data-width-class', state.widthClass);
    };
    // A display change swaps layouts; keep whatever was a third of the way down the main pane in place.
    if (applied !== null && applied !== state.display) {
      keepPlace(win.document, { x: reading.width * 0.3, y: reading.height / 3 }, apply);
    } else {
      apply();
    }
    applied = state.display;
    onState(state);
  };
  const schedule = (): void => {
    clearTimeout(timer);
    timer = setTimeout(evaluate, SETTLE_MS);
  };

  const posture = win.navigator.devicePosture;
  win.addEventListener('resize', schedule);
  win.addEventListener('orientationchange', schedule);
  win.addEventListener(OVERRIDE_EVENT, schedule);
  win.visualViewport?.addEventListener('resize', schedule);
  posture?.addEventListener('change', schedule);
  evaluate();

  return () => {
    clearTimeout(timer);
    win.removeEventListener('resize', schedule);
    win.removeEventListener('orientationchange', schedule);
    win.removeEventListener(OVERRIDE_EVENT, schedule);
    win.visualViewport?.removeEventListener('resize', schedule);
    posture?.removeEventListener('change', schedule);
  };
}
