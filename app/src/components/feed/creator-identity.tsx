import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { UserAvatar } from "@/components/user-avatar";
import { BrandColors, FontFamily, MAX_FONT_SCALE, Radius, Space } from "@/constants/theme";
import type { FeedCreator } from "@/lib/feed";

type CreatorIdentityProps = {
  creator: FeedCreator;
  /** Hidden on the viewer's own posts. */
  showFollow: boolean;
  onFollow: () => void;
  onOpenProfile: () => void;
  followAccessibilityHint?: string;
};

/**
 * Avatar, @username and a compact Follow button that shows the viewer's
 * state: Follow, Following, or Requested (private account, pending).
 * Avatar and username open the creator's profile.
 */
export function CreatorIdentity({
  creator,
  showFollow,
  onFollow,
  onOpenProfile,
  followAccessibilityHint,
}: CreatorIdentityProps) {
  const { t } = useTranslation();
  const handle = creator.username ? `@${creator.username}` : t("common.creator");
  const state = creator.viewerFollow;
  const isActive = state !== "none";
  const accessibilityLabel =
    state === "following"
      ? t("common.follow.followingLabel", { handle })
      : state === "requested"
        ? t("common.follow.requestedLabel", { handle })
        : t("common.follow.noneLabel", { handle });

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={handle}
        accessibilityHint={t("common.hints.opensProfile")}
        onPress={onOpenProfile}
        hitSlop={{ top: 4, bottom: 4 }}
        style={({ pressed }) => [styles.creator, pressed && styles.pressed]}
      >
        <UserAvatar
          uri={creator.avatarUrl}
          size={36}
          accessibilityLabel={t("common.profilePhotoOf", { handle })}
        />

        <Text style={styles.username} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {handle}
        </Text>
      </Pressable>

      {showFollow && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={followAccessibilityHint}
          accessibilityState={{ selected: isActive }}
          onPress={onFollow}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          style={({ pressed }) => [
            styles.follow,
            isActive && styles.followActive,
            pressed && styles.pressed,
          ]}
        >
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.followLabel}>
            {t(`common.follow.${state}`)}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[2],
  },

  creator: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[2],
  },

  username: {
    flexShrink: 1,
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.heading,
    fontSize: 15,
    lineHeight: 20,
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowRadius: 3,
  },

  follow: {
    height: 28,
    justifyContent: "center",
    paddingHorizontal: Space[3],
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: BrandColors.text.inverse,
  },

  followActive: {
    borderColor: "rgba(255, 255, 255, 0.4)",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },

  pressed: {
    opacity: 0.7,
  },

  followLabel: {
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.button,
    fontSize: 13,
    lineHeight: 16,
  },
});
