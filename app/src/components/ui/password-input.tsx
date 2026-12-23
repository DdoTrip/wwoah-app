import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  useColorScheme,
  View,
} from "react-native";

import { Colors, ControlSize, Radius, Space, Typography } from "@/constants/theme";

/** A password field that people can uncover to check what they typed. */
export function PasswordInput(props: Omit<TextInputProps, "secureTextEntry" | "style">) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;
  const [isVisible, setIsVisible] = useState(false);

  return (
    <View>
      <TextInput
        {...props}
        placeholderTextColor={colors.placeholder}
        secureTextEntry={!isVisible}
        autoCapitalize="none"
        autoCorrect={false}
        style={[
          styles.input,
          {
            backgroundColor: colors.backgroundElement,
            borderColor: colors.border,
            color: colors.text,
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(isVisible ? "auth.hidePassword" : "auth.showPassword")}
        onPress={() => setIsVisible((previous) => !previous)}
        style={styles.toggle}
      >
        <Ionicons
          name={isVisible ? "eye-off-outline" : "eye-outline"}
          size={22}
          color={colors.textSecondary}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    ...Typography.body,
    // With a fixed line height the typed text sits lower than the placeholder.
    lineHeight: undefined,
    minHeight: ControlSize.minTouchTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingLeft: Space[4],
    // Room for the button.
    paddingRight: ControlSize.minTouchTarget + Space[1],
    paddingVertical: Space[3],
  },

  toggle: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: ControlSize.minTouchTarget + Space[1],
    alignItems: "center",
    justifyContent: "center",
  },
});
