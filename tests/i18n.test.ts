import { describe, it, expect } from "vitest";
import {
  DEFAULT_LOCALE,
  INTL_LOCALES,
  LOCALES,
  LOCALE_COOKIE,
  LOCALE_NAMES,
  isLocale,
  localeDir,
  resolveLocale,
} from "../src/i18n/config";
import {
  getDictionary,
  mergeMessages,
  rawDictionaries,
  translate,
  type Messages,
} from "../src/i18n/dictionary";
import tr from "../src/i18n/locales/tr.json";
import en from "../src/i18n/locales/en.json";

// ============================================================================
// i18n dictionary completeness: tr/en full coverage, other languages have no empty
// values, and missing keys fall back first to English, then to Turkish.
// ============================================================================

describe("i18n config", () => {
  it("supported languages list and default", () => {
    expect([...LOCALES]).toEqual(["tr", "en", "de", "fr", "es", "pt", "ru", "zh", "ja", "ar"]);
    expect(DEFAULT_LOCALE).toBe("tr");
    expect(LOCALE_COOKIE).toBe("fo_lang");
  });

  it("name and Intl locale are defined for every language", () => {
    for (const locale of LOCALES) {
      expect(LOCALE_NAMES[locale]?.trim()).toBeTruthy();
      expect(INTL_LOCALES[locale]?.trim()).toBeTruthy();
    }
  });

  it("invalid language code falls back to the default", () => {
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("de")).toBe("de");
    expect(resolveLocale("xx")).toBe("tr");
    expect(resolveLocale(undefined)).toBe("tr");
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("pt-BR")).toBe(false);
  });

  it("Arabic is RTL, other languages are LTR", () => {
    expect(localeDir("ar")).toBe("rtl");
    for (const locale of LOCALES) {
      if (locale !== "ar") expect(localeDir(locale)).toBe("ltr");
    }
  });
});

describe("dictionary files", () => {
  it("tr and en have the same key set", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(tr).sort());
  });

  it("tr and en are complete: no empty values", () => {
    for (const [locale, dict] of [
      ["tr", tr],
      ["en", en],
    ] as const) {
      const empty = Object.entries(dict).filter(
        ([, value]) => typeof value !== "string" || value.trim() === "",
      );
      expect(empty, `${locale} empty values`).toEqual([]);
    }
  });

  it("keys defined in every language are inside the tr/en set and have no empty values", () => {
    const allowed = new Set(Object.keys(tr));
    for (const locale of LOCALES) {
      for (const [key, value] of Object.entries(rawDictionaries[locale])) {
        expect(allowed.has(key), `${locale}: unknown key ${key}`).toBe(true);
        expect(
          typeof value === "string" && value.trim() !== "",
          `${locale}: empty value ${key}`,
        ).toBe(true);
      }
    }
  });

  it("every language covers all intro.* keys", () => {
    const introKeys = Object.keys(tr).filter((key) => key.startsWith("intro."));
    expect(introKeys.length).toBeGreaterThan(30);
    for (const locale of LOCALES) {
      const missing = introKeys.filter((key) => !(key in rawDictionaries[locale]));
      expect(missing, `${locale} missing intro keys`).toEqual([]);
    }
  });
});

describe("fallback and translation", () => {
  it("a missing key falls back to English first", () => {
    // de.json covers only the landing page; the Console title comes from English.
    expect("console.panel.timeline" in rawDictionaries.de).toBe(false);
    const dict = getDictionary("de");
    expect(dict["console.panel.timeline"]).toBe(en["console.panel.timeline"]);
  });

  it("no key remains unresolved in any language", () => {
    const trKeys = Object.keys(tr);
    for (const locale of LOCALES) {
      const dict = getDictionary(locale);
      for (const key of trKeys) {
        expect(dict[key]?.trim(), `${locale}: ${key}`).toBeTruthy();
      }
    }
  });

  it("mergeMessages layers: tr base, en fallback, language on top", () => {
    const base: Messages = { a: "tr-a", b: "tr-b" };
    const fallback: Messages = { a: "en-a", c: "en-c" };
    const requested: Messages = { a: "de-a", b: "   " };
    const merged = mergeMessages(base, fallback, requested);
    expect(merged.a).toBe("de-a");
    expect(merged.b).toBe("tr-b"); // an empty value does not override the layer
    expect(merged.c).toBe("en-c");
  });

  it("translate interpolates variables and preserves unknown keys", () => {
    expect(translate("tr", "intro.plans.ctaChoose", { plan: "Pro" })).toBe("Pro ile devam et");
    expect(translate("en", "intro.plans.ctaChoose", { plan: "Pro" })).toBe("Continue with Pro");
    expect(translate("de", "intro.plans.ctaChoose", { plan: "Pro" })).toBe("Mit Pro fortfahren");
    expect(translate("en", "__yok__")).toBe("__yok__");
  });

  it("Arabic dictionary actually returns Arabic text", () => {
    const dict = getDictionary("ar");
    expect(dict["intro.auth.login"]).toBe("تسجيل الدخول");
    expect(dict["intro.plans.ctaStart"]).toBe("ابدأ الآن");
  });
});
