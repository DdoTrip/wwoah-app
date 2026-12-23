import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { LinkRow } from "@/components/ui/link-row";
import { ScreenHeader } from "@/components/ui/screen-header";
import { BrandColors, ControlSize, Space } from "@/constants/theme";
import { LANGUAGE_NAMES, useLanguageChoice } from "@/i18n/language";
import { allowAnalytics, denyAnalytics, IS_ANALYTICS_AVAILABLE } from "@/lib/analytics";
import { supabase } from "@/lib/supabase";
import {
  ARE_LEGAL_PAGES_AVAILABLE,
  contactSupport,
  openLegalPage,
  sendFeedback,
} from "@/lib/support";
import { useUsageConsent } from "@/lib/usage-consent";
import { useAuth } from "@/providers/auth-context";

/** The viewer's account. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const usageConsent = useUsageConsent();
  const languageChoice = useLanguageChoice();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  async function handleSignOut(): Promise<void> {
    setErrorMessage(null);
    setIsSigningOut(true);

    try {
      // Only this phone. Changing the password is what signs the others out.
      const { error } = await supabase.auth.signOut({ scope: "local" });

      if (error) {
        setErrorMessage(t("settings.signOutFailed"));
        return;
      }

      goBack();
    } catch (error: unknown) {
      console.error("WWOAH sign-out failed:", error);
      setErrorMessage(t("common.errors.generic"));
    } finally {
      setIsSigningOut(false);
    }
  }

  const usageData = IS_ANALYTICS_AVAILABLE && (
    <View style={styles.setting}>
      <View style={styles.settingText}>
        <ThemedText type="body">{t("settings.usage.label")}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {t("settings.usage.description")}
        </ThemedText>
      </View>
      <Switch
        accessibilityLabel={t("settings.usage.label")}
        value={usageConsent === "granted"}
        onValueChange={(isAllowed) => (isAllowed ? allowAnalytics() : denyAnalytics())}
        trackColor={{ true: BrandColors.accent.primary }}
        thumbColor={BrandColors.background.primary}
      />
    </View>
  );

  const languageLink = (
    <LinkRow
      label={t("settings.language")}
      value={
        languageChoice === "system" ? t("settings.languageSystem") : LANGUAGE_NAMES[languageChoice]
      }
      onPress={() => router.push("/language")}
    />
  );

  const helpLinks = (
    <>
      <LinkRow
        label={t("settings.communityRules")}
        onPress={() => router.push("/community-rules")}
      />
      {ARE_LEGAL_PAGES_AVAILABLE && (
        <>
          <LinkRow label={t("settings.terms")} onPress={() => void openLegalPage("terms")} />
          <LinkRow label={t("settings.privacy")} onPress={() => void openLegalPage("privacy")} />
        </>
      )}
      <LinkRow label={t("settings.sendFeedback")} onPress={() => void sendFeedback()} />
      <LinkRow label={t("settings.contact")} onPress={() => void contactSupport()} />
    </>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title={t("settings.title")} onBack={goBack} />

      <ScrollView contentContainerStyle={styles.content}>
        {user ? (
          <>
            <View style={styles.account}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t("settings.signedInAs")}
              </ThemedText>
              <ThemedText type="body">{user.email ?? t("common.member")}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {t("settings.emailPrivate")}
              </ThemedText>
            </View>

            <View>
              <LinkRow
                label={t("settings.blockedAccounts")}
                onPress={() => router.push("/blocked-accounts")}
              />
              {languageLink}
              {helpLinks}
            </View>

            {usageData}

            {errorMessage && (
              <ThemedText
                type="bodySmall"
                lightColor="#C62828"
                darkColor="#FF8A80"
                accessibilityRole="alert"
              >
                {errorMessage}
              </ThemedText>
            )}

            <Button
              label={t("settings.signOut")}
              variant="outline"
              isBusy={isSigningOut}
              onPress={() => void handleSignOut()}
            />

            <Button
              label={t("settings.deleteAccount.title")}
              variant="ghost"
              disabled={isSigningOut}
              onPress={() => router.push("/delete-account")}
            />
          </>
        ) : (
          <>
            <View>
              {languageLink}
              {helpLinks}
            </View>
            {usageData}
            <Button label={t("common.signIn")} onPress={() => router.replace("/auth/sign-in")} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  content: {
    gap: Space[6],
    paddingHorizontal: Space[4],
    paddingVertical: Space[4],
  },

  account: {
    gap: Space[1],
  },

  setting: {
    minHeight: ControlSize.minTouchTarget,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[4],
  },

  settingText: {
    flex: 1,
    gap: Space[1],
  },
});
