import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, useColorScheme, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Colors, ControlSize, Space } from "@/constants/theme";

type HeaderButton = {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
};

/** Header of the screens that follow the system appearance. */
export function ScreenHeader({
  title = "",
  onBack,
  action,
}: {
  title?: string;
  onBack?: () => void;
  action?: HeaderButton;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <View style={styles.side}>
        {onBack && <IconButton icon="chevron-back" label={t("common.back")} onPress={onBack} />}
      </View>
      <ThemedText
        type="button"
        accessible={title !== ""}
        accessibilityRole="header"
        numberOfLines={1}
        style={styles.title}
      >
        {title}
      </ThemedText>
      <View style={styles.side}>{action && <IconButton {...action} />}</View>
    </View>
  );
}

function IconButton({ icon, label, onPress }: HeaderButton) {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={ControlSize.icon} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Space[2],
  },

  side: {
    width: ControlSize.minTouchTarget,
  },

  title: {
    flex: 1,
    textAlign: "center",
  },

  button: {
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  pressed: {
    opacity: 0.6,
  },
});
