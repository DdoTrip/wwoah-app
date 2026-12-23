import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { Space } from "@/constants/theme";
import { ONBOARDING_STEPS } from "@/lib/onboarding";

type ProfilePromptProps = {
  onEditProfile: () => void;
  onSkip: () => void;
  isBusy?: boolean;
};

export function ProfilePrompt({ onEditProfile, onSkip, isBusy = false }: ProfilePromptProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <ThemedText themeColor="accentText" style={styles.progress}>
          {t("onboarding.progress", { step: 5, total: ONBOARDING_STEPS })}
        </ThemedText>

        <ThemedText type="h1" style={styles.title}>
          {t("onboarding.profile.title")}
        </ThemedText>

        <ThemedText type="body" style={styles.description}>
          {t("onboarding.profile.description")}
        </ThemedText>

        <ThemedText type="body" style={styles.helperText}>
          {t("onboarding.profile.note")}
        </ThemedText>
      </View>

      <View style={styles.footer}>
        <Button
          label={t("onboarding.profile.edit")}
          accessibilityHint={t("onboarding.profile.editHint")}
          isBusy={isBusy}
          onPress={onEditProfile}
        />
        <Button
          label={t("onboarding.profile.later")}
          variant="ghost"
          accessibilityHint={t("onboarding.profile.laterHint")}
          disabled={isBusy}
          onPress={onSkip}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: Space[6],
    paddingVertical: Space[8],
  },

  content: {
    flex: 1,
    justifyContent: "center",
  },

  progress: {
    marginBottom: Space[4],
  },

  title: {
    marginBottom: Space[4],
  },

  description: {
    lineHeight: 26,
    marginBottom: Space[4],
  },

  helperText: {
    lineHeight: 24,
    opacity: 0.7,
  },

  footer: {
    gap: Space[3],
  },
});
