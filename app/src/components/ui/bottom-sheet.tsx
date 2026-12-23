import { type PropsWithChildren, type ReactNode, useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandColors, Colors, Radius, Space } from "@/constants/theme";
import { useReduceMotion } from "@/hooks/use-reduce-motion";

const OPEN_MS = 260;
const CLOSE_MS = 200;
/** Dragging the header this far, or this fast, closes the sheet. */
const CLOSE_DISTANCE = 96;
const CLOSE_VELOCITY = 0.8;
/** Light: the video behind must stay watchable. */
const BACKDROP_OPACITY = 0.3;

/**
 * `isOpen` changes as the keyboard starts to move; `height` stays until it has
 * gone, so there is always sheet behind it.
 */
function useKeyboard(): { isOpen: boolean; height: number } {
  const [keyboard, setKeyboard] = useState({ isOpen: false, height: 0 });

  useEffect(() => {
    const isIos = Platform.OS === "ios";
    const subscriptions = [
      Keyboard.addListener(isIos ? "keyboardWillShow" : "keyboardDidShow", (event) =>
        setKeyboard({ isOpen: true, height: event.endCoordinates.height }),
      ),
      Keyboard.addListener(isIos ? "keyboardWillHide" : "keyboardDidHide", () =>
        setKeyboard((latest) => ({ ...latest, isOpen: false })),
      ),
      Keyboard.addListener("keyboardDidHide", () => setKeyboard({ isOpen: false, height: 0 })),
    ];

    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);

  return keyboard;
}

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  onClose: () => void;
  /** The sheet is gone: another modal can open now (iOS shows one at a time). */
  onClosed?: () => void;
  /** Share of the screen the sheet takes; what is behind stays visible. */
  heightRatio: number;
  /** Read by screen readers on the area outside the sheet. */
  closeLabel: string;
  /** Can be dragged down to close. */
  header: ReactNode;
}>;

/**
 * Sheet that leaves the top of the screen visible. With the keyboard open it
 * gives up height instead of going under the status bar.
 */
export function BottomSheet({
  visible,
  onClose,
  onClosed,
  heightRatio,
  closeLabel,
  header,
  children,
}: BottomSheetProps) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboard();
  const reduceMotion = useReduceMotion();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;
  const sheetHeight = Math.round(windowHeight * heightRatio);

  // Stays mounted while it slides out.
  const [isMounted, setIsMounted] = useState(visible);
  const offset = useRef(new Animated.Value(sheetHeight)).current;
  const onCloseRef = useRef(onClose);
  const onClosedRef = useRef(onClosed);

  if (visible && !isMounted) {
    setIsMounted(true);
  }

  useEffect(() => {
    onCloseRef.current = onClose;
    onClosedRef.current = onClosed;
  });

  useEffect(() => {
    if (!isMounted) {
      return;
    }

    const animation = Animated.timing(offset, {
      toValue: visible ? 0 : sheetHeight,
      duration: reduceMotion ? 0 : visible ? OPEN_MS : CLOSE_MS,
      useNativeDriver: true,
    });

    animation.start(({ finished }) => {
      if (finished && !visible) {
        setIsMounted(false);

        // iOS reports it from the Modal, once it is really dismissed.
        if (Platform.OS !== "ios") {
          onClosedRef.current?.();
        }
      }
    });

    return () => animation.stop();
  }, [visible, isMounted, sheetHeight, reduceMotion, offset]);

  const [panResponder] = useState(() =>
    PanResponder.create({
      // Claimed from the start: otherwise the Modal takes the touch and the
      // header never hears about the drag. Its buttons still go first.
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, { dy }) => offset.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > CLOSE_DISTANCE || vy > CLOSE_VELOCITY) {
          onCloseRef.current();
        } else {
          Animated.spring(offset, { toValue: 0, bounciness: 0, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(offset, { toValue: 0, bounciness: 0, useNativeDriver: true }).start();
      },
    }),
  );

  return (
    <Modal
      visible={isMounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onDismiss={Platform.OS === "ios" ? onClosed : undefined}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.backdrop,
          {
            opacity: offset.interpolate({
              inputRange: [0, sheetHeight],
              outputRange: [BACKDROP_OPACITY, 0],
              extrapolate: "clamp",
            }),
          },
        ]}
      />

      {visible && keyboard.height > 0 && (
        <View
          pointerEvents="none"
          style={[
            styles.behindKeyboard,
            { height: keyboard.height, backgroundColor: colors.background },
          ]}
        />
      )}

      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          style={[styles.outside, { minHeight: insets.top + Space[4] }]}
        />

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              height: sheetHeight,
              backgroundColor: colors.background,
              // The keyboard already covers the home indicator.
              paddingBottom: keyboard.isOpen ? 0 : insets.bottom,
              transform: [{ translateY: offset }],
            },
          ]}
        >
          <View {...panResponder.panHandlers}>
            <View style={[styles.grabber, { backgroundColor: colors.border }]} />
            {header}
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },

  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: BrandColors.background.inverse,
  },

  behindKeyboard: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },

  outside: {
    flexGrow: 1,
    flexShrink: 0,
  },

  sheet: {
    flexShrink: 1,
    overflow: "hidden",
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },

  grabber: {
    alignSelf: "center",
    width: 36,
    height: 4,
    marginTop: Space[2],
    borderRadius: Radius.full,
  },
});
