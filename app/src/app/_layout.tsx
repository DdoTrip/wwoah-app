import { Inter_400Regular, Inter_500Medium } from "@expo-google-fonts/inter";
import { Poppins_600SemiBold, Poppins_700Bold } from "@expo-google-fonts/poppins";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, type AppStateStatus, useColorScheme } from "react-native";

import { Colors } from "@/constants/theme";
import { useFollowPhoneLanguage } from "@/i18n";
import { AuthProvider } from "@/providers/auth-provider";
import { track } from "@/lib/analytics";
import { supabase } from "@/lib/supabase";

/** Loads the tabs under a Recipe opened by a link, so it is a sheet with a way back. */
export const unstable_settings = {
  anchor: "(tabs)",
};

const navigationThemes = {
  light: {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: Colors.light.accent,
      background: Colors.light.background,
      card: Colors.light.background,
      text: Colors.light.text,
      border: Colors.light.border,
    },
  },
  dark: {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      primary: Colors.dark.accent,
      background: Colors.dark.background,
      card: Colors.dark.background,
      text: Colors.dark.text,
      border: Colors.dark.border,
    },
  },
};

SplashScreen.preventAutoHideAsync().catch(() => {
  // Expo may already control the splash screen during fast refresh.
});

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useFollowPhoneLanguage();

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    track("app_opened");
  }, []);

  useEffect(() => {
    const handleAppStateChange = (state: AppStateStatus) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    };

    handleAppStateChange(AppState.currentState);

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      subscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {
        // The splash screen may already be hidden.
      });
    }
  }, [fontsLoaded]);

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return null;
  }

  return (
    <ThemeProvider value={colorScheme === "dark" ? navigationThemes.dark : navigationThemes.light}>
      {/* Video screens override it while they are visible. */}
      <StatusBar style="auto" />
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="recipe/[postId]"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [1],
              sheetCornerRadius: 24,
              sheetGrabberVisible: true,
            }}
          />
          <Stack.Screen name="recreate/[postId]" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="result/new/[postId]" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="result/[postId]" options={{ presentation: "fullScreenModal" }} />
        </Stack>
      </AuthProvider>
    </ThemeProvider>
  );
}
