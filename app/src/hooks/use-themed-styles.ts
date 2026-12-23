import { useMemo } from "react";
import { useColorScheme } from "react-native";

import { Colors } from "@/constants/theme";

export type ThemeColors = (typeof Colors)["light" | "dark"];

export function useColors(): ThemeColors {
  return useColorScheme() === "dark" ? Colors.dark : Colors.light;
}

/** Styles that follow the system appearance. Define `create` outside the component. */
export function useThemedStyles<Styles>(create: (colors: ThemeColors) => Styles): Styles {
  const colors = useColors();

  return useMemo(() => create(colors), [create, colors]);
}
