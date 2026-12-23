import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Space } from "@/constants/theme";
import { MIN_AGE } from "@/content/community-rules";
import { classifyRequestFailure } from "@/lib/network";
import { acceptRules, hasAcceptedRules } from "@/lib/rules";
import { SUPPORT_EMAIL } from "@/lib/support";
import { useAuth } from "@/providers/auth-context";

/**
 * The Community rules. Members who have not accepted them yet, because
 * their account is older than the rules, can do it here.
 */
export default function CommunityRulesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const viewerId = user?.id ?? null;
  const sections = t("rules.sections", {
    returnObjects: true,
    age: MIN_AGE,
    email: SUPPORT_EMAIL,
  });
  const [needsAcceptance, setNeedsAcceptance] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!viewerId) {
      return;
    }

    let isActive = true;

    hasAcceptedRules(viewerId).then(
      (hasAccepted) => isActive && setNeedsAcceptance(!hasAccepted),
      // Accepting twice is harmless, so when in doubt the button is there.
      () => isActive && setNeedsAcceptance(true),
    );

    return () => {
      isActive = false;
    };
  }, [viewerId]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const handleAccept = async () => {
    if (!viewerId) {
      return;
    }

    setErrorMessage(null);
    setIsAccepting(true);

    try {
      await acceptRules(viewerId);
      goBack();
    } catch (error: unknown) {
      setErrorMessage(
        classifyRequestFailure(error) === "offline"
          ? t("common.errors.offline")
          : t("rules.saveFailed"),
      );
    } finally {
      setIsAccepting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title={t("rules.title")} onBack={goBack} />

      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="body">{t("rules.intro")}</ThemedText>

        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <ThemedText type="h3" accessibilityRole="header">
              {section.title}
            </ThemedText>
            {section.items.map((item) => (
              <ThemedText key={item} type="body">
                {item}
              </ThemedText>
            ))}
          </View>
        ))}

        {viewerId && needsAcceptance && (
          <View style={styles.section}>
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
              label={t("rules.accept", { age: MIN_AGE })}
              isBusy={isAccepting}
              onPress={() => void handleAccept()}
            />
          </View>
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
    paddingTop: Space[4],
    paddingBottom: Space[12],
  },

  section: {
    gap: Space[3],
  },
});
