"use client";

import { LOCALE_NAMES, isLocale, type Locale } from "@/i18n/config";
import { availableLocales } from "@/i18n/dictionary";
import { useI18n } from "@/i18n/client";

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  const locales = availableLocales();

  return (
    <label className={`relative inline-flex items-center ${className}`}>
      <span className="sr-only">{t("lang.label")}</span>
      <select
        value={locale}
        onChange={(e) => {
          if (isLocale(e.target.value)) setLocale(e.target.value as Locale);
        }}
        aria-label={t("lang.switchAria")}
        title={t("lang.switchAria")}
        className="cursor-pointer appearance-none border border-line bg-panel px-2.5 py-1 font-mono text-[10.5px] tracking-[0.06em] text-mut uppercase outline-none transition-colors hover:border-amber hover:text-amber focus:border-amber"
      >
        {locales.map((code) => (
          <option key={code} value={code} className="bg-void text-ink">
            {LOCALE_NAMES[code]}
          </option>
        ))}
      </select>
      <span aria-hidden className="pointer-events-none absolute right-2 text-[8px] text-dim">
        ▾
      </span>
    </label>
  );
}
