import { cookies } from "next/headers";
import { LEGACY_LOCALE_COOKIE, LOCALE_COOKIE, resolveLocale, type Locale } from "./config";

/** Reads the active language from the cookie (fo_lang) in server components. */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return resolveLocale(store.get(LOCALE_COOKIE)?.value ?? store.get(LEGACY_LOCALE_COOKIE)?.value);
}
