import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { UserAvatar } from "@/components/user-avatar";
import { FontFamily, Space } from "@/constants/theme";
import type { CreatorSummary } from "@/lib/looks";

type CreatorProps = {
  creator: CreatorSummary;
  onPress: (creatorId: string) => void;
};

/** A creator in the search results. */
export function CreatorRow({ creator, onPress }: CreatorProps) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[`@${creator.username}`, creator.displayName].filter(Boolean).join(", ")}
      accessibilityHint={t("common.hints.opensProfile")}
      onPress={() => onPress(creator.id)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <UserAvatar uri={creator.avatarUrl} size={48} accessibilityLabel="" />
      <View style={styles.names}>
        <ThemedText type="body" numberOfLines={1} style={styles.username}>
          @{creator.username}
        </ThemedText>
        {creator.displayName && (
          <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1}>
            {creator.displayName}
          </ThemedText>
        )}
      </View>
    </Pressable>
  );
}

/** A suggested creator, in a horizontal list. */
export function CreatorBubble({ creator, onPress }: CreatorProps) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`@${creator.username}`}
      accessibilityHint={t("common.hints.opensProfile")}
      onPress={() => onPress(creator.id)}
      style={({ pressed }) => [styles.bubble, pressed && styles.pressed]}
    >
      <UserAvatar uri={creator.avatarUrl} size={64} accessibilityLabel="" />
      <ThemedText type="caption" numberOfLines={1} style={styles.bubbleName}>
        {creator.username}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
    paddingHorizontal: Space[4],
    paddingVertical: Space[2],
  },

  names: {
    flex: 1,
  },

  username: {
    fontFamily: FontFamily.meta,
  },

  bubble: {
    width: 76,
    alignItems: "center",
    gap: Space[1],
  },

  bubbleName: {
    textAlign: "center",
  },

  pressed: {
    opacity: 0.7,
  },
});
