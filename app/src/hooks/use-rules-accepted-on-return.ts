import { useFocusEffect } from "expo-router";
import { useCallback } from "react";

import { hasAcceptedRules } from "@/lib/rules";

/**
 * A publish screen that asked for the Community rules shows a warning until
 * they are accepted. The rules open on top of it, so when the viewer comes
 * back, check again and call `onAccepted` to clear the warning.
 */
export function useRulesAcceptedOnReturn(
  isWaiting: boolean,
  viewerId: string | null | undefined,
  onAccepted: () => void,
): void {
  useFocusEffect(
    useCallback(() => {
      if (!isWaiting || !viewerId) {
        return;
      }

      let isActive = true;

      // Not accepted or unknown (offline): the warning stays, and Publish
      // asks again.
      hasAcceptedRules(viewerId).then(
        (accepted) => isActive && accepted && onAccepted(),
        () => undefined,
      );

      return () => {
        isActive = false;
      };
    }, [isWaiting, viewerId, onAccepted]),
  );
}
