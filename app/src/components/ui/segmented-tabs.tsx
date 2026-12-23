import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, useColorScheme, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { BrandColors, Colors, ControlSize, FontFamily, Space } from "@/constants/theme";

export type SegmentedTab<Key extends string> = {
  key: Key;
  label: string;
  icon?: ComponentProps<typeof Ionicons>["name"];
};

/** Tabs inside a screen, e.g. Posts / Recreations / Saved. */
export function SegmentedTabs<Key extends string>({
  tabs,
  selected,
  onSelect,
}: {
  tabs: SegmentedTab<Key>[];
  selected: Key;
  onSelect: (key: Key) => void;
}) {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <View accessibilityRole="tablist" style={[styles.tabs, { borderBottomColor: colors.border }]}>
      {tabs.map(({ key, label, icon }) => {
        const isSelected = key === selected;

        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(key)}
            style={[styles.tab, isSelected && styles.selected]}
          >
            {icon && <Ionicons name={icon} size={14} color={colors.textSecondary} />}
            <ThemedText
              type="bodySmall"
              themeColor={isSelected ? "text" : "textSecondary"}
              style={isSelected ? styles.selectedLabel : undefined}
            >
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  tab: {
    flex: 1,
    minHeight: ControlSize.minTouchTarget,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Space[1],
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },

  selected: {
    borderBottomColor: BrandColors.accent.primary,
  },

  selectedLabel: {
    fontFamily: FontFamily.meta,
  },
});
