import { Image } from "expo-image";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { BrandColors, ControlSize, FontFamily } from "@/constants/theme";
import { formatCount } from "@/lib/format";

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro asset module.
const woahLips = require("@/assets/images/woah-lips.png");

type WoahActionProps = {
  count: number;
  /** True once the viewer has given this post a WOAH. */
  active: boolean;
  onPress: () => void;
  accessibilityHint?: string;
};

/**
 * WOAH reaction: the brand lips symbol, never a generic heart.
 * Uses the monochrome brand lips, tinted white when inactive and pink when active.
 * Giving a WOAH plays a short pop; Reanimated skips it under Reduce Motion.
 */
export function WoahAction({ count, active, onPress, accessibilityHint }: WoahActionProps) {
  const { t } = useTranslation();
  const scale = useSharedValue(1);
  const wasActive = useRef(active);

  useEffect(() => {
    // Only a change to active pops: mounting an already-WOAHed post does not.
    if (active && !wasActive.current) {
      scale.value = withSequence(
        withTiming(1.3, { duration: 110 }),
        withSpring(1, { damping: 9, stiffness: 260 }),
      );
    }

    wasActive.current = active;
  }, [active, scale]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`WOAH, ${count}`}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      <Animated.View style={iconStyle}>
        <Image
          source={woahLips}
          contentFit="contain"
          tintColor={active ? BrandColors.accent.primary : BrandColors.text.inverse}
          style={styles.icon}
        />
      </Animated.View>
      <Text style={styles.count}>{formatCount(t, count)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minWidth: ControlSize.minTouchTarget,
    minHeight: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  pressed: {
    opacity: 0.7,
  },

  icon: {
    width: 34,
    height: 26,
  },

  count: {
    marginTop: 2,
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.meta,
    fontSize: 12,
    lineHeight: 16,
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowRadius: 3,
  },
});
