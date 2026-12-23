import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthGate } from "@/components/auth-gate";
import { Colors, ControlSize, Space } from "@/constants/theme";

type AuthGateSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Runs after the sheet closes and before sign-in opens. */
  onBeforeSignIn?: () => void;
};

/**
 * Contextual AuthGate for guest actions (WOAH, Save, Follow…).
 * The guest stays where they were, and signing in brings them back to it.
 */
export function AuthGateSheet({ visible, onClose, onBeforeSignIn }: AuthGateSheetProps) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
            onPress={onClose}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>

        <AuthGate
          onBeforeSignIn={() => {
            onClose();
            onBeforeSignIn?.();
          }}
          onContinueBrowsing={onClose}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  header: {
    alignItems: "flex-end",
    paddingHorizontal: Space[2],
  },

  close: {
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  pressed: {
    opacity: 0.6,
  },
});
