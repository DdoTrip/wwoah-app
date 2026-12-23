import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { BrandColors, Radius, Space } from "@/constants/theme";
import { ONBOARDING_STEPS } from "@/lib/onboarding";

type IntroStepNumber = 1 | 2 | 3;

/** The same icons these actions have in the rest of the app. */
const ICONS: Record<IntroStepNumber, ComponentProps<typeof Ionicons>["name"]> = {
  1: "search",
  2: "sparkles-outline",
  3: "videocam-outline",
};

type IntroStepProps = {
  step: IntroStepNumber;
  title: string;
  description: string;
  onContinue: () => void;
};

export function IntroStep({ step, title, description, onContinue }: IntroStepProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} alwaysBounceVertical={false}>
        <View style={styles.icon}>
          <Ionicons name={ICONS[step]} size={36} color={BrandColors.text.primary} />
        </View>

        <ThemedText themeColor="accentText" style={styles.progress}>
          {t("onboarding.progress", { step, total: ONBOARDING_STEPS })}
        </ThemedText>

        <ThemedText type="h1" style={styles.title}>
          {title}
        </ThemedText>

        <ThemedText type="body">{description}</ThemedText>
      </ScrollView>

      <Button label={t("common.continue")} onPress={onContinue} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: Space[4],
    paddingHorizontal: Space[6],
    paddingVertical: Space[8],
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
  },
  icon: {
    width: 80,
    height: 80,
    marginBottom: Space[6],
    borderRadius: Radius.full,
    backgroundColor: BrandColors.accent.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  progress: {
    marginBottom: Space[4],
  },
  title: {
    marginBottom: Space[4],
  },
});
