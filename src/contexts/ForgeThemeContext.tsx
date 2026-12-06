/** Theme context for the forge backdrop (molten or frost), read by AnimatedForgeBackground. */
/* eslint-disable react-refresh/only-export-components -- context module exports provider + hook */
import { createContext, useContext, useMemo, useState, ReactNode } from 'react';

/**
 * Visual theme for the shared forge backdrop.
 *
 * - `default` / `molten`: the Iron Forged orange-and-red ember aesthetic (Team A / Molten).
 * - `frost`: a blue-and-white variant used for Team B / Frost on the seasonal event tab.
 *
 * `molten` and `default` render identically today; `molten` is kept as a distinct value so
 * the seasonal tab can set an explicit team theme rather than relying on the fallback.
 */
export type ForgeTheme = 'default' | 'molten' | 'frost';

interface ForgeThemeContextValue {
  theme: ForgeTheme;
  /** Sets the active backdrop theme. Callers must reset to `default` when they unmount. */
  setTheme: (theme: ForgeTheme) => void;
}

const ForgeThemeContext = createContext<ForgeThemeContextValue | undefined>(undefined);

/**
 * Provides the active forge backdrop theme to the background and any page that wants to
 * override it (e.g. the seasonal event tab tinting by team).
 *
 * @param children - Subtree that can read/override the backdrop theme.
 * @returns Context provider wrapping the app shell.
 */
export function ForgeThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ForgeTheme>('default');
  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ForgeThemeContext.Provider value={value}>{children}</ForgeThemeContext.Provider>;
}

/**
 * Reads the forge backdrop theme context.
 *
 * Falls back to a no-op `default` theme when used outside a provider so the background
 * still renders (e.g. in isolated tests) instead of throwing.
 *
 * @returns The current theme and its setter.
 */
export function useForgeTheme(): ForgeThemeContextValue {
  const context = useContext(ForgeThemeContext);
  if (!context) {
    return { theme: 'default', setTheme: () => {} };
  }
  return context;
}
