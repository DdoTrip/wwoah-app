import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { StyleSheet, useColorScheme, View } from "react-native";

import { Colors, Radius } from "@/constants/theme";

type UserAvatarProps = {
  uri: string | null;
  size: number;
  accessibilityLabel: string;
};

export function UserAvatar({ uri, size, accessibilityLabel }: UserAvatarProps) {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.container,
        {
          width: size,
          height: size,
          backgroundColor: colors.backgroundElement,
          borderColor: colors.border,
        },
      ]}
    >
      <Ionicons name="person" size={size * 0.45} color={colors.textSecondary} />

      {uri && <Image source={{ uri }} contentFit="cover" style={StyleSheet.absoluteFill} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: Radius.full,
  },
});
