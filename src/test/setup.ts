/** Vitest setup (vite.config.ts test.setupFiles): jest-dom matchers and jsdom shims. */

import '@testing-library/jest-dom/vitest';

// jsdom has no object URLs; screenshot previews call these.
if (typeof URL.createObjectURL !== 'function') {
  Object.assign(URL, { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} });
}

// jsdom has no matchMedia; components that check prefers-reduced-motion need one.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.assign(window, {
    matchMedia: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
