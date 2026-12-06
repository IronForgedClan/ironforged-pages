/** App-wide fold state store for foldable phones, started in main.tsx and read through useFoldable. */
import { useSyncExternalStore } from 'react';
import type { FoldState } from '@/lib/foldable/classify';
import { startFoldWatcher, type FoldWindow } from '@/lib/foldable/watcher';

let current: FoldState | null = null;
const listeners = new Set<() => void>();
let started = false;

/** Starts the one app-wide fold watcher (main.tsx, before first paint, so CSS has the data attributes). */
export function startFoldStore(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  startFoldWatcher(window as unknown as FoldWindow, (s) => {
    current = s;
    listeners.forEach((l) => l());
  });
}

function subscribe(l: () => void): () => void {
  startFoldStore();
  listeners.add(l);
  return () => listeners.delete(l);
}

/** @returns The settled fold state (null before the watcher has run, e.g. during tests without a window). */
export function useFoldable(): FoldState | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
