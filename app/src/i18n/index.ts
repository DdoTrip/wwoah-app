import { useLocales } from "expo-localization";
import i18n from "i18next";
import { useEffect } from "react";
import { initReactI18next } from "react-i18next";

import {
  currentLanguage,
  FALLBACK_LANGUAGE,
  type LanguageChoice,
  LANGUAGES,
  saveLanguageChoice,
} from "@/i18n/language";
import { resources } from "@/i18n/resources";

/**
 * Texts of the app. Components read them with `useTranslation()`, so they
 * change with the language. `i18n.t` is only for texts made when something
 * happens, such as an alert: in a component it would keep the old language.
 */
void i18n.use(initReactI18next).init({
  resources,
  lng: currentLanguage(),
  fallbackLng: FALLBACK_LANGUAGE,
  supportedLngs: [...LANGUAGES],
  // The texts are in the app, so they are ready before the first screen.
  initAsync: false,
  // React Native does not render HTML.
  interpolation: { escapeValue: false },
});

export function changeLanguage(choice: LanguageChoice): void {
  saveLanguageChoice(choice);
  void i18n.changeLanguage(currentLanguage());
}

/** Android can change the phone's language while the app is open. */
export function useFollowPhoneLanguage(): void {
  const locales = useLocales();

  useEffect(() => {
    const language = currentLanguage();

    if (language !== i18n.language) {
      void i18n.changeLanguage(language);
    }
  }, [locales]);
}

export default i18n;
