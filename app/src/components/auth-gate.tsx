import { useRouter } from "expo-router";
import type { PropsWithChildren } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, useColorScheme, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { Colors, Space } from "@/constants/theme";
import { useAuth } from "@/providers/auth-context";

type ProtectedTab = "create" | "activity" | "profile";

type AuthGateProps = PropsWithChildren<{
  /** Omit to return to Home after signing in. */
  returnTo?: ProtectedTab;
  /** Runs before leaving for sign-up or sign-in, e.g. to dismiss the sheet hosting the gate. */
  onBeforeSignIn?: () => void;
  /** Where the gate can be dismissed. Tabs omit it: their bar already leads elsewhere. */
  onContinueBrowsing?: () => void;
}>;

export function AuthGate({
  children,
  returnTo,
  onBeforeSignIn,
  onContinueBrowsing,
}: AuthGateProps) {
  const { t } = useTranslation();
  const { session, isLoading } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  if (isLoading) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (session) {
    return <>{children}</>;
  }

  const open = (pathname: "/auth/sign-up" | "/auth/sign-in") => {
    onBeforeSignIn?.();
    router.push(returnTo ? { pathname, params: { returnTo } } : pathname);
  };

  // The sheet that hosts a dismissible gate already leaves room for its header.
  const paddingTop = Space[4] + (onContinueBrowsing ? 0 : insets.top);

  // Scrolls on small phones with large text.
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop }]}
      alwaysBounceVertical={false}
    >
      <ThemedText type="h1" accessibilityRole="header" style={styles.centered}>
        {t("auth.gate.title")}
      </ThemedText>

      <ThemedText type="body" themeColor="textSecondary" style={styles.centered}>
        {t("auth.gate.message")}
      </ThemedText>

      <View style={styles.actions}>
        <Button label={t("common.createAccount")} onPress={() => open("/auth/sign-up")} />
        <Button
          label={t("auth.gate.logIn")}
          variant="outline"
          onPress={() => open("/auth/sign-in")}
        />

        {onContinueBrowsing && (
          <Button
            label={t("auth.gate.continueBrowsing")}
            variant="ghost"
            onPress={onContinueBrowsing}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: "center",
  },

  content: {
    flexGrow: 1,
    justifyContent: "center",
    gap: Space[3],
    paddingHorizontal: Space[6],
    paddingBottom: Space[4],
  },

  centered: {
    textAlign: "center",
  },

  actions: {
    gap: Space[3],
    marginTop: Space[3],
  },
});
