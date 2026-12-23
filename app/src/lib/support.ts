import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Alert, Platform } from "react-native";

import i18n from "@/i18n";
import { currentLanguage, type Language } from "@/i18n/language";

export const SUPPORT_EMAIL = "demo@example.com";

const LEGAL_PAGES = {
  es: {
    privacy: "https://example.com/privacy",
    terms: "https://example.com/terms",
  },
  en: {
    privacy: "https://example.com/en/privacy",
    terms: "https://example.com/en/terms",
  },
} as const satisfies Record<Language, unknown>;

/** The web is not published yet, so test builds (eas.json) leave the links out. */
export const ARE_LEGAL_PAGES_AVAILABLE = process.env.EXPO_PUBLIC_IS_TEST_BUILD !== "true";

export async function openLegalPage(page: "privacy" | "terms"): Promise<void> {
  const url = LEGAL_PAGES[currentLanguage()][page];

  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    Alert.alert(i18n.t("settings.support.pageFailed"), i18n.t("settings.support.readAt", { url }));
  }
}

/** Opens an email to the team, or shows the address on phones without a mail app. */
export async function contactSupport(): Promise<void> {
  try {
    await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=WWOAH`);
  } catch {
    Alert.alert(
      i18n.t("settings.contact"),
      i18n.t("settings.support.writeTo", { email: SUPPORT_EMAIL }),
    );
  }
}

/** The model, never the phone's name: people name their phones after themselves. */
function describeApp(): string {
  const version = Constants.expoConfig?.version ?? "unknown";
  const system = `${Device.osName ?? Platform.OS} ${Device.osVersion ?? ""}`.trim();

  return `WWOAH ${version}, ${Device.modelName ?? "unknown phone"}, ${system}`;
}

/** Opens an email that already says which app version and phone it comes from. */
export async function sendFeedback(): Promise<void> {
  const details = describeApp();
  const subject = encodeURIComponent(i18n.t("settings.support.feedbackSubject"));
  const body = encodeURIComponent(
    `${i18n.t("settings.support.feedbackQuestion")}\n\n\n\n---\n${details}`,
  );

  try {
    await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`);
  } catch {
    Alert.alert(
      i18n.t("settings.sendFeedback"),
      i18n.t("settings.support.writeToWith", { email: SUPPORT_EMAIL, details }),
    );
  }
}
