import type { User } from "@supabase/supabase-js";
import { useEffect } from "react";

import i18n from "@/i18n";
import { currentLanguage } from "@/i18n/language";
import { saveAccountLanguage } from "@/lib/auth";

/**
 * Keeps the app's language in the account, so WWOAH's emails use it too.
 * If saving fails, it tries again the next time the app opens.
 */
export function useAccountLanguage(user: User | null): void {
  const userId = user?.id;
  const savedLanguage: unknown = user?.user_metadata.language;

  useEffect(() => {
    if (!userId) {
      return;
    }

    const saveIfChanged = () => {
      const language = currentLanguage();

      if (language !== savedLanguage) {
        void saveAccountLanguage(language);
      }
    };

    saveIfChanged();
    i18n.on("languageChanged", saveIfChanged);

    return () => {
      i18n.off("languageChanged", saveIfChanged);
    };
  }, [userId, savedLanguage]);
}
