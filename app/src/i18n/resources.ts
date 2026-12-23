import activityEn from "@/i18n/locales/en/activity.json";
import authEn from "@/i18n/locales/en/auth.json";
import commonEn from "@/i18n/locales/en/common.json";
import createEn from "@/i18n/locales/en/create.json";
import discoverEn from "@/i18n/locales/en/discover.json";
import feedEn from "@/i18n/locales/en/feed.json";
import onboardingEn from "@/i18n/locales/en/onboarding.json";
import profileEn from "@/i18n/locales/en/profile.json";
import recipeEn from "@/i18n/locales/en/recipe.json";
import recreateEn from "@/i18n/locales/en/recreate.json";
import resultEn from "@/i18n/locales/en/result.json";
import rulesEn from "@/i18n/locales/en/rules.json";
import safetyEn from "@/i18n/locales/en/safety.json";
import settingsEn from "@/i18n/locales/en/settings.json";
import activityEs from "@/i18n/locales/es/activity.json";
import authEs from "@/i18n/locales/es/auth.json";
import commonEs from "@/i18n/locales/es/common.json";
import createEs from "@/i18n/locales/es/create.json";
import discoverEs from "@/i18n/locales/es/discover.json";
import feedEs from "@/i18n/locales/es/feed.json";
import onboardingEs from "@/i18n/locales/es/onboarding.json";
import profileEs from "@/i18n/locales/es/profile.json";
import recipeEs from "@/i18n/locales/es/recipe.json";
import recreateEs from "@/i18n/locales/es/recreate.json";
import resultEs from "@/i18n/locales/es/result.json";
import rulesEs from "@/i18n/locales/es/rules.json";
import safetyEs from "@/i18n/locales/es/safety.json";
import settingsEs from "@/i18n/locales/es/settings.json";
import type { Language } from "@/i18n/language";

/** The source language: its keys are the ones the code can use. */
export const en = {
  activity: activityEn,
  auth: authEn,
  common: commonEn,
  create: createEn,
  discover: discoverEn,
  feed: feedEn,
  onboarding: onboardingEn,
  profile: profileEn,
  recipe: recipeEn,
  recreate: recreateEn,
  result: resultEn,
  rules: rulesEn,
  safety: safetyEn,
  settings: settingsEn,
};

const es: typeof en = {
  activity: activityEs,
  auth: authEs,
  common: commonEs,
  create: createEs,
  discover: discoverEs,
  feed: feedEs,
  onboarding: onboardingEs,
  profile: profileEs,
  recipe: recipeEs,
  recreate: recreateEs,
  result: resultEs,
  rules: rulesEs,
  safety: safetyEs,
  settings: settingsEs,
};

export const resources: Record<Language, { translation: typeof en }> = {
  en: { translation: en },
  es: { translation: es },
};
