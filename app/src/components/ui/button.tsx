import { ActivityIndicator, Pressable, StyleSheet, useColorScheme } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { BrandColors, Colors, Radius, Space } from "@/constants/theme";

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "outline" | "ghost" | "danger";
  disabled?: boolean;
  isBusy?: boolean;
  accessibilityHint?: string;
};

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  isBusy = false,
  accessibilityHint,
}: ButtonProps) {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;
  const isDisabled = disabled || isBusy;
  const dangerColor = colorScheme === "dark" ? "#FF8A80" : "#C62828";
  const textColor = {
    primary: BrandColors.text.primary,
    outline: colors.text,
    ghost: colors.text,
    danger: dangerColor,
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: isBusy }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === "primary" && styles.primary,
        variant === "outline" && [styles.outline, { borderColor: colors.border }],
        variant === "danger" && [styles.outline, { borderColor: dangerColor }],
        (pressed || isDisabled) && styles.inactive,
      ]}
    >
      {isBusy ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <ThemedText type="button" style={[styles.label, { color: textColor }]}>
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    textAlign: "center",
  },

  base: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[4],
    borderRadius: Radius.md,
  },

  primary: {
    minHeight: 52,
    backgroundColor: BrandColors.accent.primary,
  },

  outline: {
    borderWidth: 1,
  },

  inactive: {
    opacity: 0.6,
  },
});
