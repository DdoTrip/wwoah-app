import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text } from "react-native";

import { BrandColors, ControlSize, FontFamily } from "@/constants/theme";
import { formatCount } from "@/lib/format";

type IconName = ComponentProps<typeof Ionicons>["name"];

type RailActionProps = {
  icon: IconName;
  label: string;
  /** Toggle actions (e.g. Save): selected state, icon and colour. */
  active?: boolean;
  activeIcon?: IconName;
  onPress: () => void;
  /** Shown under the icon when provided. */
  count?: number;
  accessibilityHint?: string;
};

/** Icon action for the feed's right rail, with a 44 pt minimum target. */
export function RailAction({
  icon,
  label,
  active,
  activeIcon,
  onPress,
  count,
  accessibilityHint,
}: RailActionProps) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? label : `${label}, ${count}`}
      accessibilityHint={accessibilityHint}
      accessibilityState={active === undefined ? undefined : { selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      <Ionicons
        name={active && activeIcon ? activeIcon : icon}
        size={30}
        color={active ? BrandColors.accent.primary : BrandColors.text.inverse}
        style={styles.icon}
      />
      {count !== undefined && <Text style={styles.count}>{formatCount(t, count)}</Text>}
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
    textShadowColor: "rgba(0, 0, 0, 0.4)",
    textShadowRadius: 3,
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
