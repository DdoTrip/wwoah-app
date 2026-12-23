import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** How far the shade reaches below the status bar: the header and its fade. */
const REACH = 96;

/** Keeps the white header readable over bright videos. Render it under the header. */
export function TopScrim() {
  const insets = useSafeAreaInsets();

  return <View pointerEvents="none" style={[styles.scrim, { height: insets.top + REACH }]} />;
}

const styles = StyleSheet.create({
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    experimental_backgroundImage:
      "linear-gradient(to bottom, rgba(11, 11, 11, 0.65) 0%, rgba(11, 11, 11, 0.5) 60%, rgba(11, 11, 11, 0) 100%)",
  },
});
