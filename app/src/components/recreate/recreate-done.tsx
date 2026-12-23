import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OriginalLook } from "@/components/recreate/original-look";
import { BrandColors, ControlSize, FontFamily, Radius, Space, Typography } from "@/constants/theme";
import { type ThemeColors, useThemedStyles } from "@/hooks/use-themed-styles";
import type { RecipeDetail } from "@/lib/recipe";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const woahLips = require("@/assets/images/woah-lips.png");

type RecreateDoneProps = {
  recipe: RecipeDetail;
  hasResult: boolean;
  /** Opens the composer, or the Result once it is published. */
  onResult: () => void;
  onReview: () => void;
  onClose: () => void;
};

/** A completed attempt: the moment to show the result. */
export function RecreateDone({
  recipe,
  hasResult,
  onResult,
  onReview,
  onClose,
}: RecreateDoneProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const resultLabel = hasResult ? t("feed.cta.result_published") : t("feed.cta.completed");
  const closeLabel = hasResult ? t("common.keepDiscovering") : t("recreate.doneScreen.later");
  const insets = useSafeAreaInsets();
  const total = recipe.steps.length;

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <Image
          source={woahLips}
          tintColor={BrandColors.accent.primary}
          contentFit="contain"
          style={styles.lips}
          accessible={false}
        />
        <View style={styles.tag}>
          <Text style={styles.tagLabel}>{t("recreate.doneScreen.tag", { count: total })}</Text>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {t("recreate.doneScreen.title")}
        </Text>
        <Text style={styles.message}>
          {hasResult
            ? t("recreate.doneScreen.published")
            : recipe.creatorUsername
              ? t("recreate.doneScreen.show", { username: recipe.creatorUsername })
              : t("recreate.doneScreen.showUnknown")}
        </Text>
        <OriginalLook recipe={recipe} canWatch />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space[3] }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={resultLabel}
          onPress={onResult}
          style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed]}
        >
          <Text style={[styles.buttonLabel, styles.primaryLabel]}>{resultLabel}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("recreate.doneScreen.review")}
          onPress={onReview}
          style={({ pressed }) => [styles.button, styles.outline, pressed && styles.pressed]}
        >
          <Text style={styles.buttonLabel}>{t("recreate.doneScreen.review")}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          style={({ pressed }) => [styles.later, pressed && styles.pressed]}
        >
          <Text style={styles.laterLabel}>{closeLabel}</Text>
        </Pressable>
      </View>
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      flexGrow: 1,
      alignItems: "center",
      gap: Space[4],
      paddingHorizontal: Space[6],
      paddingVertical: Space[8],
    },

    lips: {
      width: 112,
      height: 64,
    },

    tag: {
      paddingHorizontal: Space[3],
      paddingVertical: Space[1],
      borderRadius: Radius.full,
      backgroundColor: BrandColors.accent.subtle,
    },

    tagLabel: {
      ...Typography.meta,
      color: BrandColors.text.primary,
    },

    title: {
      ...Typography.display,
      color: colors.text,
      textAlign: "center",
    },

    message: {
      ...Typography.body,
      color: colors.textSecondary,
      textAlign: "center",
    },

    footer: {
      gap: Space[2],
      paddingHorizontal: Space[4],
      paddingTop: Space[3],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },

    button: {
      minHeight: 52,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: Radius.full,
    },

    primary: {
      backgroundColor: BrandColors.accent.primary,
    },

    outline: {
      borderWidth: 1.5,
      borderColor: colors.text,
    },

    buttonLabel: {
      ...Typography.button,
      color: colors.text,
    },

    primaryLabel: {
      color: BrandColors.text.primary,
    },

    later: {
      minHeight: ControlSize.minTouchTarget,
      alignItems: "center",
      justifyContent: "center",
    },

    laterLabel: {
      color: colors.textSecondary,
      fontFamily: FontFamily.meta,
      fontSize: 15,
      lineHeight: 20,
    },

    pressed: {
      opacity: 0.7,
    },
  });
