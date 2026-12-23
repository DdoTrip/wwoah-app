import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, TextInput, useColorScheme, View } from "react-native";

import { Colors, ControlSize, Radius, Space, Typography } from "@/constants/theme";

/** Keep aligned with search_terms (migration 013). */
const MAX_QUERY_LENGTH = 100;

export function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <View style={[styles.field, { backgroundColor: colors.backgroundElement }]}>
      <Ionicons name="search" size={ControlSize.iconCompact} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={t("discover.searchPlaceholder")}
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={t("discover.searchLabel")}
        maxLength={MAX_QUERY_LENGTH}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, { color: colors.text }]}
      />
      {value.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("discover.clear")}
          onPress={() => onChange("")}
          style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
        >
          <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[2],
    paddingLeft: Space[3],
    borderRadius: Radius.md,
  },

  input: {
    ...Typography.body,
    // A fixed lineHeight cuts single-line text on iOS.
    lineHeight: undefined,
    flex: 1,
    height: "100%",
    paddingVertical: 0,
    paddingRight: Space[3],
  },

  clear: {
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  pressed: {
    opacity: 0.6,
  },
});
