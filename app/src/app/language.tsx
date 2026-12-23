import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ScreenHeader } from "@/components/ui/screen-header";
import { BrandColors, Space } from "@/constants/theme";
import { useColors } from "@/hooks/use-themed-styles";
import { changeLanguage } from "@/i18n";
import { LANGUAGE_NAMES, type LanguageChoice, LANGUAGES, useLanguageChoice } from "@/i18n/language";

/** The language of the app: the phone's, or one chosen here. */
export default function LanguageScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const choice = useLanguageChoice();

  const options: { value: LanguageChoice; label: string }[] = [
    { value: "system", label: t("settings.languageSystem") },
    ...LANGUAGES.map((language) => ({ value: language, label: LANGUAGE_NAMES[language] })),
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader
        title={t("settings.language")}
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/settings"))}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <View accessibilityRole="radiogroup">
          {options.map(({ value, label }) => (
            <LanguageRow
              key={value}
              label={label}
              isSelected={value === choice}
              onPress={() => changeLanguage(value)}
            />
          ))}
        </View>

        <ThemedText type="caption" themeColor="textSecondary">
          {t("settings.languageNote")}
        </ThemedText>
      </ScrollView>
    </SafeAreaView>
  );
}

function LanguageRow({
  label,
  isSelected,
  onPress,
}: {
  label: string;
  isSelected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: isSelected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <ThemedText type="body" style={styles.label}>
        {label}
      </ThemedText>
      {isSelected && <Ionicons name="checkmark" size={22} color={BrandColors.accent.primary} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  content: {
    gap: Space[4],
    paddingHorizontal: Space[4],
    paddingVertical: Space[4],
  },

  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  label: {
    flex: 1,
  },

  pressed: {
    opacity: 0.6,
  },
});
