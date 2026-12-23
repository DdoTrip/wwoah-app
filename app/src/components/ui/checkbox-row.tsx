import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { BrandColors, ControlSize, Space } from "@/constants/theme";
import { useColors } from "@/hooks/use-themed-styles";

type CheckboxRowProps = {
  label: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  disabled?: boolean;
};

export function CheckboxRow({ label, isChecked, onChange, disabled = false }: CheckboxRowProps) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: isChecked, disabled }}
      disabled={disabled}
      onPress={() => onChange(!isChecked)}
      style={({ pressed }) => [styles.row, (pressed || disabled) && styles.inactive]}
    >
      <Ionicons
        name={isChecked ? "checkbox" : "square-outline"}
        size={24}
        color={isChecked ? BrandColors.accent.primary : colors.textSecondary}
      />
      <ThemedText type="bodySmall" style={styles.label}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: ControlSize.minTouchTarget,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
  },

  label: {
    flex: 1,
  },

  inactive: {
    opacity: 0.6,
  },
});
