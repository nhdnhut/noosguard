import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type AdminTheme = 'dark' | 'light';

const THEME_STORAGE_KEY = 'ng_admin_theme';
const MOTION_STORAGE_KEY = 'ng_reduced_motion';

interface PreferencesContextValue {
  adminTheme: AdminTheme;
  setAdminTheme: (next: AdminTheme) => void;
  toggleAdminTheme: () => void;
  reducedMotion: boolean;
  setReducedMotion: (next: boolean) => void;
  toggleReducedMotion: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [adminTheme, setAdminTheme] = useState<AdminTheme>(() => {
    if (typeof window === 'undefined') return 'dark';
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' ? 'light' : 'dark';
  });

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const stored = window.localStorage.getItem(MOTION_STORAGE_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, adminTheme);
    }
    document.documentElement.setAttribute('data-theme', adminTheme);
    document.documentElement.setAttribute('data-admin-theme', adminTheme);
  }, [adminTheme]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MOTION_STORAGE_KEY, String(reducedMotion));
    }
    document.documentElement.setAttribute('data-reduced-motion', String(reducedMotion));
  }, [reducedMotion]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      adminTheme,
      setAdminTheme,
      toggleAdminTheme: () => setAdminTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
      reducedMotion,
      setReducedMotion,
      toggleReducedMotion: () => setReducedMotion((prev) => !prev),
    }),
    [adminTheme, reducedMotion],
  );

  return createElement(PreferencesContext.Provider, { value }, children);
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  const [fallbackTheme, setFallbackTheme] = useState<AdminTheme>('dark');
  const [fallbackReducedMotion, setFallbackReducedMotion] = useState<boolean>(false);

  if (ctx) return ctx;

  return {
    adminTheme: fallbackTheme,
    setAdminTheme: setFallbackTheme,
    toggleAdminTheme: () => setFallbackTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
    reducedMotion: fallbackReducedMotion,
    setReducedMotion: setFallbackReducedMotion,
    toggleReducedMotion: () => setFallbackReducedMotion((prev) => !prev),
  };
}
