import { useNavigation } from "expo-router";
import { useCallback } from "react";

/** Switches to Home and leaves it on the feed, whatever was open there. */
export function useGoHome() {
  const navigation = useNavigation();

  return useCallback(
    (params?: Record<string, string>) => {
      // `pop` returns to the feed that is already loaded. router.navigate
      // would stack a second one over a profile or video left open in Home.
      (navigation as { navigate: (name: string, params: object) => void }).navigate("(home)", {
        screen: "index",
        params,
        pop: true,
      });
    },
    [navigation],
  );
}
