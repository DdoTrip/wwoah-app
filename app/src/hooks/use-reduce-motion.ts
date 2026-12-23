import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Mirrors the OS "Reduce Motion" setting and follows its changes. */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let isActive = true;

    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (isActive) {
          setReduceMotion(enabled);
        }
      },
      () => {
        // Keep the default: motion allowed.
      },
    );

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);

    return () => {
      isActive = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}
