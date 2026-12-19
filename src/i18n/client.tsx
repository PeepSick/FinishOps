"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  LEGACY_LOCALE_COOKIE,
  LOCALE_COOKIE,
  intlLocale,
  localeDir,
  resolveLocale,
  type Locale,
} from "./config";
import { getDictionary, translate, type MessageKey } from "./dictionary";

type I18nContextValue = {
  locale: Locale;
  dir: "ltr" | "rtl";
  intl: string;
  setLocale: (next: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

function formatMessage(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

export function I18nProvider({
  locale: initialLocale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const [selected, setSelected] = useState<Locale | null>(null);
  const locale = selected ?? initialLocale;

  const setLocale = useCallback((next: Locale) => {
    const safe = resolveLocale(next);
    const cookie = `path=/; max-age=31536000; samesite=lax`;
    document.cookie = `${LOCALE_COOKIE}=${safe}; ${cookie}`;
    document.cookie = `${LEGACY_LOCALE_COOKIE}=${safe}; ${cookie}`;
    setSelected(safe);
    document.documentElement.lang = safe;
    document.documentElement.dir = localeDir(safe);
  }, []);

  const value = useMemo<I18nContextValue>(() => {
    const dict = getDictionary(locale);
    return {
      locale,
      dir: localeDir(locale),
      intl: intlLocale(locale),
      setLocale,
      t: (key, vars) => formatMessage(dict[key] ?? translate(locale, key), vars),
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside <I18nProvider>");
  }
  return ctx;
}
