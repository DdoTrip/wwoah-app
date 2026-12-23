import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { BrandColors, FontFamily, Radius, Space, Typography } from "@/constants/theme";
import { useReduceMotion } from "@/hooks/use-reduce-motion";
import type { RequestFailure } from "@/lib/network";

const SKELETON_COLOR = "#1F1F22";
const MUTED_TEXT = "#C7C7CC";

/** Placeholder with the shape of a feed post while the first page loads. */
export function FeedSkeleton() {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );

    pulse.start();

    return () => pulse.stop();
  }, [opacity, reduceMotion]);

  return (
    <View
      style={styles.fill}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t("feed.loading")}
    >
      <Animated.View style={[styles.skeleton, { opacity }]}>
        <View style={styles.skeletonRail}>
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={styles.skeletonDot} />
          ))}
        </View>

        <View style={styles.skeletonBottom}>
          <View style={styles.skeletonRow}>
            <View style={styles.skeletonAvatar} />
            <View style={[styles.skeletonLine, { width: 120 }]} />
          </View>
          <View style={[styles.skeletonLine, { width: "80%" }]} />
          <View style={[styles.skeletonLine, { width: "55%" }]} />
          <View style={styles.skeletonButton} />
        </View>
      </Animated.View>
    </View>
  );
}

type FeedMessageProps = {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

/** Centered message on the dark feed background (empty and error states). */
export function FeedMessage({ title, message, actionLabel, onAction }: FeedMessageProps) {
  return (
    <View style={[styles.fill, styles.center]}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.message}>{message}</Text>

      {actionLabel && onAction && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionLabel}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

type FeedErrorProps = {
  failure: RequestFailure | null;
  onRetry: () => void;
};

/** First page failed: explain why when we can tell, and offer a retry. */
export function FeedError({ failure, onRetry }: FeedErrorProps) {
  const { t } = useTranslation();
  return failure === "offline" ? (
    <FeedMessage
      title={t("common.errors.offlineTitle")}
      message={t("feed.offlineMessage")}
      actionLabel={t("common.tryAgain")}
      onAction={onRetry}
    />
  ) : (
    <FeedMessage
      title={t("feed.loadFailed")}
      message={t("common.errors.server")}
      actionLabel={t("common.tryAgain")}
      onAction={onRetry}
    />
  );
}

type FeedNoticeProps = {
  message: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  top: number;
  actionLabel?: string;
  onAction?: () => void;
};

/**
 * Discreet notice over loaded videos (offline, refresh or next page failed).
 * It never hides the content; with an action it becomes a 44 pt button.
 */
export function FeedNotice({ message, icon, top, actionLabel, onAction }: FeedNoticeProps) {
  const content = (
    <>
      <Ionicons name={icon} size={16} color={BrandColors.text.inverse} />
      <Text style={styles.bannerText}>{message}</Text>
      {actionLabel && <Text style={styles.bannerAction}>{actionLabel}</Text>}
    </>
  );

  if (actionLabel && onAction) {
    return (
      <View pointerEvents="box-none" style={[styles.bannerSlot, { top }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${message} ${actionLabel}`}
          accessibilityLiveRegion="polite"
          onPress={onAction}
          style={({ pressed }) => [styles.banner, styles.bannerButton, pressed && styles.pressed]}
        >
          {content}
        </Pressable>
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={[styles.bannerSlot, { top }]}>
      <View style={styles.banner} accessibilityLiveRegion="polite" accessibilityRole="alert">
        {content}
      </View>
    </View>
  );
}

type VideoUnavailableProps = {
  isRetrying: boolean;
  onRetry: () => void;
};

/**
 * Shown over the poster when a video cannot play. Only the button takes
 * touches, so swiping and the rest of the post keep working.
 */
export function VideoUnavailable({ isRetrying, onRetry }: VideoUnavailableProps) {
  const { t } = useTranslation();
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.center]}>
      <View style={styles.unavailable}>
        <View style={styles.unavailableRow} accessible accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={20} color={BrandColors.text.inverse} />
          <Text style={styles.unavailableText}>{t("feed.unavailable.message")}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.tryAgain")}
          accessibilityHint={t("feed.unavailable.hint")}
          accessibilityState={{ disabled: isRetrying, busy: isRetrying }}
          disabled={isRetrying}
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, (pressed || isRetrying) && styles.pressed]}
        >
          <Text style={styles.retryLabel}>
            {isRetrying ? t("feed.unavailable.loading") : t("common.tryAgain")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: BrandColors.background.inverse,
  },

  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[6],
  },

  title: {
    ...Typography.h3,
    color: BrandColors.text.inverse,
    textAlign: "center",
  },

  message: {
    ...Typography.bodySmall,
    marginTop: Space[2],
    color: MUTED_TEXT,
    textAlign: "center",
  },

  action: {
    minHeight: 48,
    minWidth: 160,
    marginTop: Space[6],
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[6],
    borderRadius: Radius.full,
    backgroundColor: BrandColors.accent.primary,
  },

  pressed: {
    opacity: 0.8,
  },

  actionLabel: {
    ...Typography.button,
    color: BrandColors.text.primary,
  },

  bannerSlot: {
    position: "absolute",
    left: Space[4],
    right: Space[4],
    alignItems: "center",
  },

  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[2],
    paddingHorizontal: Space[3],
    paddingVertical: Space[2],
    borderRadius: Radius.full,
    backgroundColor: "rgba(11, 11, 11, 0.8)",
  },

  bannerButton: {
    minHeight: 44,
  },

  bannerText: {
    flexShrink: 1,
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.meta,
    fontSize: 12,
    lineHeight: 16,
  },

  bannerAction: {
    color: BrandColors.accent.soft,
    fontFamily: FontFamily.button,
    fontSize: 12,
    lineHeight: 16,
  },

  unavailable: {
    alignItems: "center",
    gap: Space[3],
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
    borderRadius: Radius.md,
    backgroundColor: "rgba(11, 11, 11, 0.7)",
  },

  unavailableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[2],
  },

  unavailableText: {
    ...Typography.bodySmall,
    color: BrandColors.text.inverse,
  },

  retry: {
    minHeight: 44,
    minWidth: 120,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[5],
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: BrandColors.text.inverse,
  },

  retryLabel: {
    ...Typography.button,
    color: BrandColors.text.inverse,
  },

  skeleton: {
    flex: 1,
    justifyContent: "flex-end",
    padding: Space[4],
    paddingBottom: Space[6],
  },

  skeletonRail: {
    position: "absolute",
    right: Space[3],
    bottom: 160,
    gap: Space[5],
  },

  skeletonDot: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: SKELETON_COLOR,
  },

  skeletonBottom: {
    gap: Space[3],
  },

  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[2],
  },

  skeletonAvatar: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: SKELETON_COLOR,
  },

  skeletonLine: {
    height: 12,
    borderRadius: Radius.sm,
    backgroundColor: SKELETON_COLOR,
  },

  skeletonButton: {
    height: 48,
    marginTop: Space[2],
    borderRadius: Radius.full,
    backgroundColor: SKELETON_COLOR,
  },
});
