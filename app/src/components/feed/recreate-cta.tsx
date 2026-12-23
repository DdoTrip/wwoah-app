import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, useColorScheme, View } from "react-native";

import {
  BrandColors,
  FontFamily,
  MAX_FONT_SCALE,
  Radius,
  Space,
  Typography,
} from "@/constants/theme";

import type { RecreateState } from "@/lib/recreations";

type RecreateCtaProps = {
  state: RecreateState;
  onPress: () => void;
  /** Overrides the state label, e.g. "Recreate this look" on Results. */
  label?: string;
  /** Saved step, shown next to "Continue Recreate". */
  progress?: { step: number; total: number };
  /** What the button sits on; only the outline style depends on it. */
  surface?: "video" | "page";
  isBusy?: boolean;
  accessibilityHint?: string;
};

export function RecreateCta({
  state,
  onPress,
  label,
  progress,
  surface = "video",
  isBusy = false,
  accessibilityHint,
}: RecreateCtaProps) {
  const { t } = useTranslation();
  const text = label ?? t(`feed.cta.${state}`);
  const isOutline = state === "result_published";
  const isDark = useColorScheme() === "dark" || surface === "video";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={progress ? t("feed.cta.progress", { label: text, ...progress }) : text}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ busy: isBusy, disabled: isBusy }}
      disabled={isBusy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        isOutline ? styles.outline : styles.filled,
        (pressed || isBusy) && styles.pressed,
      ]}
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[styles.label, isOutline && isDark && styles.outlineLabel]}
      >
        {text}
      </Text>
      {progress && (
        <View style={styles.progress}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.progressLabel}>
            {progress.step}/{progress.total}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 48,
    flexDirection: "row",
    gap: Space[2],
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[6],
    borderRadius: Radius.full,
  },

  filled: {
    backgroundColor: BrandColors.accent.primary,
  },

  outline: {
    borderWidth: 1.5,
    borderColor: BrandColors.accent.primary,
  },

  pressed: {
    opacity: 0.8,
  },

  label: {
    color: BrandColors.text.primary,
    fontFamily: FontFamily.button,
    fontSize: 16,
    lineHeight: 20,
  },

  progress: {
    paddingHorizontal: Space[2],
    paddingVertical: 2,
    borderRadius: Radius.full,
    backgroundColor: "rgba(11, 11, 11, 0.14)",
  },

  progressLabel: {
    ...Typography.meta,
    color: BrandColors.text.primary,
  },

  outlineLabel: {
    color: BrandColors.text.inverse,
  },
});
