import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ProfileView } from "@/components/profile/profile-view";
import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { ScreenHeader } from "@/components/ui/screen-header";
import { BrandColors, Space } from "@/constants/theme";
import { useProfile } from "@/hooks/use-profile";
import { useAuth } from "@/providers/auth-context";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator
          size="large"
          color={BrandColors.accent.primary}
          accessibilityLabel={t("profile.loading")}
        />
      </View>
    );
  }

  return user ? <OwnProfile userId={user.id} /> : <GuestProfile />;
}

/** Works without a username: onboarding is optional. */
function OwnProfile({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const state = useProfile(userId, userId);
  const username = state.profile?.username;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader
        title={username ? `@${username}` : t("profile.yours")}
        action={{
          icon: "settings-outline",
          label: t("settings.title"),
          onPress: () => router.push("/settings"),
        }}
      />
      <ProfileView profileId={userId} viewerId={userId} state={state} />
    </SafeAreaView>
  );
}

function GuestProfile() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.guest} alwaysBounceVertical={false}>
        <ThemedText type="h1" accessibilityRole="header">
          {t("profile.guest.title")}
        </ThemedText>
        <ThemedText type="body">{t("profile.guest.message")}</ThemedText>

        <View style={styles.guestActions}>
          <Button label={t("common.createAccount")} onPress={() => router.push("/auth/sign-up")} />
          <Button
            label={t("auth.haveAccount")}
            variant="ghost"
            onPress={() => router.push("/auth/sign-in")}
          />
          <Button
            label={t("settings.title")}
            variant="ghost"
            onPress={() => router.push("/settings")}
          />
        </View>

        <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.centered}>
          {t("profile.guest.note")}
        </ThemedText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  guest: {
    flexGrow: 1,
    justifyContent: "center",
    gap: Space[3],
    paddingHorizontal: Space[6],
    paddingVertical: Space[4],
  },

  guestActions: {
    gap: Space[2],
    marginVertical: Space[4],
  },

  centered: {
    textAlign: "center",
  },
});
