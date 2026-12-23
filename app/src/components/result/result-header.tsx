import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { BrandColors, ControlSize, Space, Typography } from "@/constants/theme";

type HeaderActionProps = {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function HeaderAction({ icon, label, onPress, disabled = false }: HeaderActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, (pressed || disabled) && styles.pressed]}
    >
      <Ionicons name={icon} size={24} color={BrandColors.text.inverse} />
    </Pressable>
  );
}

/** Header of the dark Result screens: Back, a title and optional actions. */
export function ResultHeader({
  title,
  onBack,
  actions,
}: {
  title: string;
  onBack: () => void;
  actions?: HeaderActionProps[];
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <HeaderAction icon="chevron-back" label={t("common.back")} onPress={onBack} />
      <View pointerEvents="none" style={styles.titleArea}>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={styles.actions}>
        {actions?.map((action) => (
          <HeaderAction key={action.icon} {...action} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Space[2],
  },

  titleArea: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    ...Typography.button,
    color: BrandColors.text.inverse,
  },

  actions: {
    flexDirection: "row",
  },

  action: {
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  pressed: {
    opacity: 0.6,
  },
});
