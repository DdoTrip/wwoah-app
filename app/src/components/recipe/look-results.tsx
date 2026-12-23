import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { FontFamily, Radius, Space, Typography } from "@/constants/theme";
import { type ThemeColors, useColors, useThemedStyles } from "@/hooks/use-themed-styles";
import { fetchLookResults, type LookResult } from "@/lib/results";

const TILE_WIDTH = 96;

/**
 * Other people's Results of this look. An extra of the Recipe: while it loads,
 * if it fails or if there are none, it shows nothing.
 */
export function LookResults({ postId, viewerId }: { postId: string; viewerId: string | null }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const colors = useColors();
  const router = useRouter();
  const [results, setResults] = useState<LookResult[]>([]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      fetchLookResults(postId, viewerId).then(
        (loaded) => isActive && setResults(loaded),
        () => undefined,
      );

      return () => {
        isActive = false;
      };
    }, [postId, viewerId]),
  );

  if (results.length === 0) {
    return null;
  }

  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">
        {t("recipe.results.title")}
      </Text>
      <Text style={styles.subtitle}>{t("recipe.results.subtitle")}</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.row}
        contentContainerStyle={styles.rowContent}
      >
        {results.map((result) => (
          <Pressable
            key={result.postId}
            accessibilityRole="button"
            accessibilityLabel={
              result.username
                ? t("recipe.results.by", { username: result.username })
                : t("recipe.results.byUnknown")
            }
            accessibilityHint={t("common.hints.opensVideo")}
            onPress={() =>
              router.push({ pathname: "/result/[postId]", params: { postId: result.postId } })
            }
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
          >
            <View style={styles.poster}>
              {result.posterUrl ? (
                <Image
                  source={{ uri: result.posterUrl }}
                  contentFit="cover"
                  style={StyleSheet.absoluteFill}
                  accessible={false}
                />
              ) : (
                <Ionicons name="videocam-outline" size={24} color={colors.textSecondary} />
              )}
            </View>
            <Text style={styles.username} numberOfLines={1}>
              {result.username ? `@${result.username}` : t("recipe.results.creator")}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    section: {
      marginTop: Space[8],
    },

    title: {
      ...Typography.h3,
      color: colors.text,
    },

    subtitle: {
      ...Typography.caption,
      color: colors.textSecondary,
    },

    // Bleeds to the edges of the sheet, whose content is inset by Space[5].
    row: {
      marginTop: Space[3],
      marginHorizontal: -Space[5],
    },

    rowContent: {
      gap: Space[2],
      paddingHorizontal: Space[5],
    },

    tile: {
      width: TILE_WIDTH,
      gap: Space[1],
    },

    poster: {
      aspectRatio: 9 / 16,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      borderRadius: Radius.md,
      backgroundColor: colors.backgroundElement,
    },

    username: {
      color: colors.text,
      fontFamily: FontFamily.meta,
      fontSize: 12,
      lineHeight: 16,
    },

    pressed: {
      opacity: 0.7,
    },
  });
