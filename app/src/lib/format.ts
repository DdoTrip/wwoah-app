import type { TFunction } from "i18next";

import i18n from "@/i18n";

const DIFFICULTIES = [1, 2, 3, 4, 5] as const;

/** Human label for the 1–5 difficulty stored on posts. */
export function difficultyLabel(t: TFunction, difficulty: number | null): string | null {
  const known = DIFFICULTIES.find((value) => value === difficulty);

  return known ? t(`common.difficulty.${known}`) : null;
}

/** Compact social counter: 999, 1.2K, 3.4M; in Spanish 1,2 mil, 3,4 M. */
export function formatCount(t: TFunction, value: number): string {
  if (value < 1000) {
    return String(value);
  }

  const isThousands = value < 1_000_000;
  const compact = (value / (isThousands ? 1000 : 1_000_000)).toLocaleString(i18n.language, {
    maximumFractionDigits: 1,
  });

  return isThousands
    ? t("common.count.thousands", { value: compact })
    : t("common.count.millions", { value: compact });
}

/** First line of a caption, used as a short look title. */
export function lookTitle(t: TFunction, caption: string | null, fallback?: string): string {
  const firstLine = caption?.split("\n")[0]?.trim();

  return firstLine || fallback || t("common.look.untitled");
}

/** Compact age for social timestamps: now, 5m, 3h, 2d, 4w, then a date. */
export function formatAge(t: TFunction, iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));

  if (seconds < 60) {
    return t("common.age.now");
  }

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return t("common.age.minutes", { value: minutes });
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return t("common.age.hours", { value: hours });
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return t("common.age.days", { value: days });
  }

  if (days < 35) {
    return t("common.age.weeks", { value: Math.floor(days / 7) });
  }

  return new Date(iso).toLocaleDateString(i18n.language, { day: "numeric", month: "short" });
}
