import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Space } from "@/constants/theme";
import { useColors } from "@/hooks/use-themed-styles";

/** Row that opens another screen, e.g. in Settings. */
export function LinkRow({
  label,
  value,
  onPress,
}: {
  label: string;
  /** The current choice, when the screen it opens changes one. */
  value?: string;
  onPress: () => void;
}) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={value ? { text: value } : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <ThemedText type="body" style={value ? styles.labelWithValue : styles.label}>
        {label}
      </ThemedText>
      {value && (
        <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.value}>
          {value}
        </ThemedText>
      )}
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  label: {
    flex: 1,
  },

  // With large text the value wraps, so that a short label never breaks a word.
  labelWithValue: {
    flexGrow: 1,
  },

  value: {
    flexShrink: 1,
    textAlign: "right",
  },

  pressed: {
    opacity: 0.6,
  },
});
