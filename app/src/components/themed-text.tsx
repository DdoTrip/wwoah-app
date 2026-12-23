import type { PropsWithChildren } from "react";
import { StyleSheet, Text, type TextProps, type TextStyle, useColorScheme } from "react-native";

import {
  Colors,
  FontFamily,
  MAX_FONT_SCALE,
  Typography,
  type ThemeColor,
  type TypographyToken,
} from "@/constants/theme";

type LegacyTextType =
  | "default"
  | "defaultSemiBold"
  | "title"
  | "subtitle"
  | "link"
  | "linkPrimary"
  | "code"
  | "small"
  | "smallBold";

export type ThemedTextType = LegacyTextType | TypographyToken;

export type ThemedTextProps = PropsWithChildren<
  TextProps & {
    lightColor?: string;
    darkColor?: string;
    themeColor?: ThemeColor;
    type?: ThemedTextType;
  }
>;

const legacyTypography: Record<LegacyTextType, TextStyle> = {
  default: Typography.body,

  defaultSemiBold: {
    ...Typography.body,
    fontFamily: FontFamily.heading,
  },

  title: Typography.h1,

  subtitle: Typography.h3,

  link: Typography.body,

  linkPrimary: Typography.body,

  code: {
    fontFamily: "monospace",
    fontSize: 13,
    lineHeight: 18,
  },

  small: Typography.bodySmall,

  smallBold: {
    ...Typography.bodySmall,
    fontFamily: FontFamily.meta,
  },
};

/** Already large: growing as much as the text would break words on small phones. */
const TITLES: readonly ThemedTextType[] = ["display", "h1", "h2", "title"];

function getTypographyStyle(type: ThemedTextType): TextStyle {
  if (type in Typography) {
    return Typography[type as TypographyToken];
  }

  return legacyTypography[type as LegacyTextType];
}

export function ThemedText({
  style,
  lightColor,
  darkColor,
  themeColor,
  type = "body",
  children,
  ...rest
}: ThemedTextProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const themeColors = isDark ? Colors.dark : Colors.light;

  const explicitColor = isDark ? darkColor : lightColor;

  const color =
    explicitColor ??
    (themeColor
      ? themeColors[themeColor]
      : type === "link" || type === "linkPrimary"
        ? themeColors.accent
        : themeColors.text);

  return (
    <Text
      maxFontSizeMultiplier={TITLES.includes(type) ? MAX_FONT_SCALE : undefined}
      {...rest}
      style={[styles.base, getTypographyStyle(type), { color }, style]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
  },
});
