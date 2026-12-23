import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { BrandColors, FontFamily, Radius, Space } from "@/constants/theme";
import { ONBOARDING_INTERESTS, ONBOARDING_STEPS } from "@/lib/onboarding";

type PreferencesStepProps = {
  selectedInterests: readonly string[];
  onToggleInterest: (interestId: string) => void;
  onContinue: () => void;
};

export function PreferencesStep({
  selectedInterests,
  onToggleInterest,
  onContinue,
}: PreferencesStepProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText themeColor="accentText" style={styles.progress}>
          {t("onboarding.progress", { step: 4, total: ONBOARDING_STEPS })}
        </ThemedText>

        <ThemedText type="h1" style={styles.title}>
          {t("onboarding.preferences.title")}
        </ThemedText>

        <ThemedText type="body" style={styles.description}>
          {t("onboarding.preferences.description")}
        </ThemedText>

        <View style={styles.interestsContainer}>
          {ONBOARDING_INTERESTS.map((interest) => {
            const isSelected = selectedInterests.includes(interest);

            return (
              <Pressable
                key={interest}
                accessibilityRole="button"
                accessibilityLabel={t(`common.categories.${interest}`)}
                accessibilityState={{
                  selected: isSelected,
                }}
                onPress={() => {
                  onToggleInterest(interest);
                }}
                style={({ pressed }) => [
                  styles.interestButton,
                  isSelected && styles.interestSelected,
                  pressed && styles.buttonPressed,
                ]}
              >
                <ThemedText
                  type="body"
                  style={[styles.interestText, isSelected && styles.selectedText]}
                >
                  {t(`common.categories.${interest}`)}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        <ThemedText type="body" style={styles.helperText}>
          {t("onboarding.preferences.note")}
        </ThemedText>
      </ScrollView>

      <View style={styles.footer}>
        <Button label={t("common.continue")} onPress={onContinue} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: Space[6],
    paddingVertical: Space[8],
  },

  scrollView: {
    flex: 1,
  },

  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: Space[4],
  },

  progress: {
    marginBottom: Space[4],
  },

  title: {
    marginBottom: Space[4],
  },

  description: {
    lineHeight: 26,
    marginBottom: Space[8],
  },

  interestsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Space[3],
  },

  interestButton: {
    minHeight: 48,
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: BrandColors.accent.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  interestSelected: {
    backgroundColor: BrandColors.accent.primary,
  },

  interestText: {
    fontFamily: FontFamily.meta,
  },

  selectedText: {
    color: BrandColors.text.primary,
  },

  helperText: {
    marginTop: Space[6],
    opacity: 0.7,
  },

  footer: {
    paddingTop: Space[4],
  },

  buttonPressed: {
    opacity: 0.8,
  },
});
