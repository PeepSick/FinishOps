import { FALLBACK_LOCALE, LOCALES, type Locale } from "./config";
import tr from "./locales/tr.json";
import en from "./locales/en.json";
import de from "./locales/de.json";
import fr from "./locales/fr.json";
import es from "./locales/es.json";
import pt from "./locales/pt.json";
import ru from "./locales/ru.json";
import zh from "./locales/zh.json";
import ja from "./locales/ja.json";
import ar from "./locales/ar.json";

export type Messages = Record<string, string>;
export type MessageKey = keyof typeof tr;

// Raw dictionaries: tests read them directly to check completeness and empty values.
export const rawDictionaries: Record<Locale, Partial<Messages>> = {
  tr,
  en,
  de,
  fr,
  es,
  pt,
  ru,
  zh,
  ja,
  ar,
};

const SOURCE = tr as Messages;
const cache = new Map<Locale, Messages>();

/**
 * The source language is tr; keys missing in the requested language fall back
 * first to English, then to the Turkish source. Empty/whitespace values count as "missing".
 */
export function mergeMessages(...layers: Partial<Messages>[]): Messages {
  const merged: Messages = {};
  for (const layer of layers) {
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && value.trim() !== "") {
        merged[key] = value;
      }
    }
  }
  return merged;
}

export function getDictionary(locale: Locale): Messages {
  const cached = cache.get(locale);
  if (cached) return cached;

  const merged = mergeMessages(
    SOURCE,
    rawDictionaries[FALLBACK_LOCALE] ?? {},
    rawDictionaries[locale] ?? {},
  );
  cache.set(locale, merged);
  return merged;
}

export function translate(
  locale: Locale,
  key: MessageKey | string,
  vars?: Record<string, string | number>,
): string {
  const dict = getDictionary(locale);
  const template = dict[key] ?? SOURCE[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

export function availableLocales(): readonly Locale[] {
  return LOCALES;
}
