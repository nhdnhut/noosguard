import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { BilingualText } from '../types/product';
import type { Locale, LocaleMessages } from '../types/i18n';
import { enMessages } from './locales/en';
import { viMessages } from './locales/vi';

const LOCALE_STORAGE_KEY = 'ng_locale';

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: LocaleMessages;
  pick: (pair: BilingualText) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocale] = useState<Locale>(() => {
    if (initialLocale) return initialLocale;
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'en' || saved === 'vi') return saved;
    }
    return 'vi';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    }
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nContextValue>(() => {
    const t = locale === 'vi' ? viMessages : enMessages;
    return {
      locale,
      setLocale,
      toggleLocale: () => setLocale((prev) => (prev === 'vi' ? 'en' : 'vi')),
      t,
      pick: (pair: BilingualText) => pair[locale],
    };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
