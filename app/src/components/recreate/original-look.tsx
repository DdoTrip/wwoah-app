import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { LookVideoModal } from "@/components/recreate/look-video-modal";
import { ControlSize, FontFamily, Radius, Space, Typography } from "@/constants/theme";
import { type ThemeColors, useThemedStyles } from "@/hooks/use-themed-styles";
import { lookTitle } from "@/lib/format";
import type { RecipeDetail } from "@/lib/recipe";

/** Reference to the original look, always at hand; "Watch" plays its video. */
export function OriginalLook({
  recipe,
  canWatch = false,
}: {
  recipe: RecipeDetail;
  canWatch?: boolean;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [isWatching, setIsWatching] = useState(false);
  const title = lookTitle(t, recipe.caption);

  return (
    <View style={styles.card}>
      <View style={styles.poster}>
        {recipe.posterUrl && (
          <Image
            source={{ uri: recipe.posterUrl }}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            accessible={false}
          />
        )}
      </View>

      <View style={styles.text}>
        <Text style={styles.label} numberOfLines={1}>
          {recipe.creatorUsername
            ? t("recreate.original.titleBy", { username: recipe.creatorUsername })
            : t("recreate.original.title")}
        </Text>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      {canWatch && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("recreate.original.watchLabel")}
          onPress={() => setIsWatching(true)}
          style={({ pressed }) => [styles.watch, pressed && styles.pressed]}
        >
          <Text style={styles.watchLabel}>{t("recreate.original.watch")}</Text>
        </Pressable>
      )}

      {isWatching && (
        <LookVideoModal
          videoPath={recipe.videoPath}
          title={title}
          onClose={() => setIsWatching(false)}
        />
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "stretch",
      gap: Space[3],
      padding: Space[2],
      borderRadius: Radius.md,
      backgroundColor: colors.backgroundElement,
    },

    poster: {
      width: 48,
      height: 64,
      overflow: "hidden",
      borderRadius: Radius.sm,
      backgroundColor: colors.border,
    },

    text: {
      flex: 1,
      gap: 2,
    },

    label: {
      ...Typography.meta,
      color: colors.textSecondary,
    },

    title: {
      color: colors.text,
      fontFamily: FontFamily.meta,
      fontSize: 14,
      lineHeight: 20,
    },

    watch: {
      minHeight: ControlSize.minTouchTarget,
      justifyContent: "center",
      paddingHorizontal: Space[3],
    },

    watchLabel: {
      color: colors.text,
      fontFamily: FontFamily.meta,
      fontSize: 14,
      lineHeight: 20,
      textDecorationLine: "underline",
    },

    pressed: {
      opacity: 0.6,
    },
  });
