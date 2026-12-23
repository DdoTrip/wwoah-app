import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { BrandColors, Colors, FontFamily, Radius, Space, Typography } from "@/constants/theme";
import { lookTitle } from "@/lib/format";

type ResultOriginProps = {
  caption: string | null;
  creatorUsername: string | null;
  posterUrl: string | null;
  /** Opens the original; without it the card is only a reference. */
  onPress?: () => void;
};

/** The original tutorial a Result is linked to, on dark surfaces. */
export function ResultOrigin({ caption, creatorUsername, posterUrl, onPress }: ResultOriginProps) {
  const { t } = useTranslation();
  const title = lookTitle(t, caption);
  const label = creatorUsername
    ? t("result.linkedTo", { username: creatorUsername })
    : t("result.original");

  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${label}, ${title}`}
      accessibilityHint={onPress ? t("common.hints.opensOriginalRecipe") : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.poster}>
        {posterUrl && (
          <Image
            source={{ uri: posterUrl }}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            accessible={false}
          />
        )}
      </View>
      <View style={styles.text}>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {onPress && <Ionicons name="chevron-forward" size={16} color={BrandColors.text.inverse} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
    padding: Space[2],
    paddingRight: Space[3],
    borderRadius: Radius.md,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },

  poster: {
    width: 40,
    height: 52,
    overflow: "hidden",
    borderRadius: Radius.sm,
    backgroundColor: Colors.dark.border,
  },

  text: {
    flex: 1,
    gap: 2,
  },

  label: {
    ...Typography.meta,
    color: Colors.dark.textSecondary,
  },

  title: {
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.meta,
    fontSize: 14,
    lineHeight: 20,
  },

  pressed: {
    opacity: 0.7,
  },
});
