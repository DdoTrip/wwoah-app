import "expo-sqlite/localStorage/install";
import { getLocales } from "expo-localization";
import { useSyncExternalStore } from "react";

/**
 * To add a language: translate src/i18n/locales/en, add it here and to
 * `resources`, and declare it in app.json (`locales` and `supportedLocales`).
 * `bun run i18n:check` finds what is missing.
 */
export const LANGUAGES = ["es", "en"] as const;

export type Language = (typeof LANGUAGES)[number];

/** "system" follows the phone. */
export type LanguageChoice = Language | "system";

/** For phones in a language WWOAH does not speak. */
export const FALLBACK_LANGUAGE: Language = "en";

/** Each language in its own words, so anyone finds theirs. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  es: "Español",
  en: "English",
};

/** Speakers of Spain's other languages read Spanish better than English. */
const CLOSEST_LANGUAGES: Record<string, Language> = {
  ca: "es",
  eu: "es",
  gl: "es",
};

const STORAGE_KEY = "wwoah-language";
const listeners = new Set<() => void>();

function isLanguage(value: string | null): value is Language {
  return LANGUAGES.some((language) => language === value);
}

function parse(value: string | null): LanguageChoice {
  return isLanguage(value) ? value : "system";
}

let choice = parse(localStorage.getItem(STORAGE_KEY));

export function readLanguageChoice(): LanguageChoice {
  return choice;
}

export function saveLanguageChoice(next: LanguageChoice): void {
  choice = next;
  localStorage.setItem(STORAGE_KEY, next);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function useLanguageChoice(): LanguageChoice {
  return useSyncExternalStore(subscribe, readLanguageChoice, readLanguageChoice);
}

/** The first of the phone's preferred languages that WWOAH speaks. */
function phoneLanguage(): Language {
  for (const { languageCode } of getLocales()) {
    if (isLanguage(languageCode)) {
      return languageCode;
    }

    const closest = languageCode ? CLOSEST_LANGUAGES[languageCode] : undefined;

    if (closest) {
      return closest;
    }
  }

  return FALLBACK_LANGUAGE;
}

export function currentLanguage(): Language {
  return choice === "system" ? phoneLanguage() : choice;
}
