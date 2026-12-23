import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  type ScrollViewProps,
} from "react-native";

/**
 * Scrollable form that keeps the focused field above the keyboard.
 *
 * - iOS: the native scroll view follows the cursor, multiline fields
 *   included, which KeyboardAvoidingView alone does not do.
 * - Android: the app draws edge to edge, so the window no longer resizes
 *   for the keyboard and the form has to shrink itself.
 */
export function FormScrollView(props: ScrollViewProps) {
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "android" ? "padding" : undefined}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        {...props}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
