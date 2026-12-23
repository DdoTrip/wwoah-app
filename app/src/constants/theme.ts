import "@/global.css";

import { Platform } from "react-native";

/**
 * WWOAH Design System
 *
 * Source:
 * WWOAH DAY 2 — UX FLOWS + DESIGN SYSTEM + NAVIGATION V1
 *
 * The values in BrandColors, Space, Radius and Typography are frozen
 * implementation contracts for the MVP.
 */

/**
 * Brand + semantic palette
 */
export const BrandColors = {
  accent: {
    primary: "#FF2D7A",
    soft: "#FF7BA9",
    subtle: "#FFE4EB",
  },

  background: {
    primary: "#FFFFFF",
    inverse: "#0B0B0B",
  },

  surface: {
    secondary: "#F5F5F7",
  },

  text: {
    primary: "#0B0B0B",
    secondary: "#2D2D2D",
    inverse: "#FFFFFF",
  },
} as const;

/**
 * The Day 2 specification freezes border.default as a neutral gray,
 * but does not freeze an exact hex value.
 *
 * This is therefore an implementation token, not a brand token.
 */
const BORDER_DEFAULT = "#D9D9DE";

/**
 * These names are kept compatible with the Expo starter components.
 *
 * We can progressively move product components toward the explicit
 * BrandColors API without breaking the current shell.
 */
export const Colors = {
  light: {
    text: BrandColors.text.primary,
    background: BrandColors.background.primary,
    backgroundElement: BrandColors.surface.secondary,
    backgroundSelected: BrandColors.accent.subtle,
    textSecondary: BrandColors.text.secondary,
    /** Example texts in inputs: lighter than typed text, still 4.5:1. */
    placeholder: "#6B6B70",
    tint: BrandColors.accent.primary,
    border: BORDER_DEFAULT,
    accent: BrandColors.accent.primary,
    /** Small pink text: the brand pink on white is only 3.6:1. */
    accentText: "#A81550",
  },

  dark: {
    text: BrandColors.text.inverse,
    background: BrandColors.background.inverse,

    /**
     * Dark-mode secondary surfaces are implementation values.
     * Day 2 freezes the inverse background but does not define
     * a complete dark palette yet.
     */
    backgroundElement: "#1A1A1A",
    backgroundSelected: "#2A1B22",
    textSecondary: "#C7C7CC",
    placeholder: "#8E8E93",
    tint: BrandColors.accent.primary,
    border: "#383838",
    accent: BrandColors.accent.primary,
    accentText: BrandColors.accent.soft,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * Installed Expo Google Fonts.
 *
 * Do not silently replace Poppins with a system font for branded
 * headings or CTAs.
 */
export const FontFamily = {
  display: "Poppins_700Bold",
  heading: "Poppins_600SemiBold",
  button: "Poppins_600SemiBold",

  body: "Inter_400Regular",
  meta: "Inter_500Medium",
} as const;

/**
 * Compatibility aliases for existing starter components.
 *
 * Product UI should progressively use FontFamily / Typography.
 */
export const Fonts = {
  sans: FontFamily.body,
  serif: FontFamily.body,
  rounded: FontFamily.body,
  mono: Platform.select({
    ios: "ui-monospace",
    android: "monospace",
    default: "monospace",
    web: "var(--font-mono)",
  }),
} as const;

/**
 * Poppins draws an accented capital (Ú, Å) above these line heights and the
 * phone cuts it. This room keeps it whole without moving the layout.
 */
function accentRoom(room: number) {
  return { paddingTop: room, marginTop: -room };
}

/**
 * Frozen WWOAH typography scale.
 *
 * Format from the Day 2 contract:
 * fontSize / lineHeight / family / weight.
 */
export const Typography = {
  display: {
    fontFamily: FontFamily.display,
    fontSize: 32,
    lineHeight: 38,
    ...accentRoom(5),
  },

  h1: {
    fontFamily: FontFamily.heading,
    fontSize: 28,
    lineHeight: 34,
    ...accentRoom(4),
  },

  h2: {
    fontFamily: FontFamily.heading,
    fontSize: 22,
    lineHeight: 28,
    ...accentRoom(2),
  },

  h3: {
    fontFamily: FontFamily.heading,
    fontSize: 18,
    lineHeight: 24,
  },

  body: {
    fontFamily: FontFamily.body,
    fontSize: 16,
    lineHeight: 24,
  },

  bodySmall: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 20,
  },

  caption: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
  },

  meta: {
    fontFamily: FontFamily.meta,
    fontSize: 12,
    lineHeight: 16,
  },

  button: {
    fontFamily: FontFamily.button,
    fontSize: 15,
    lineHeight: 20,
  },
} as const;

export type TypographyToken = keyof typeof Typography;

/**
 * Frozen spacing scale.
 *
 * Naming follows the Design System token contract directly:
 * space.1, space.2, space.3...
 */
export const Space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

/**
 * Legacy aliases used by the Expo starter.
 *
 * Keep these temporarily so existing generated components continue
 * compiling while the shell is migrated to WWOAH primitives.
 */
export const Spacing = {
  half: 2,
  one: Space[1],
  two: Space[2],
  three: Space[4],
  four: Space[6],
  five: Space[8],
  six: 64,
} as const;

/**
 * Frozen radius scale.
 */
export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

/**
 * Base interaction dimensions from the frozen UX contract.
 */
export const ControlSize = {
  minTouchTarget: 44,
  icon: 24,
  iconCompact: 20,
} as const;

/**
 * How much the system text size may enlarge titles and labels inside controls
 * that have a fixed size. Reading text has no limit.
 */
export const MAX_FONT_SCALE = 1.3;

/**
 * Existing Expo starter layout compatibility.
 *
 * These are implementation/layout values, not WWOAH brand tokens.
 */
export const BottomTabInset =
  Platform.select({
    ios: 50,
    android: 80,
  }) ?? 0;

export const MaxContentWidth = 800;
