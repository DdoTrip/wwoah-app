import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Space } from "@/constants/theme";
import { allowAnalytics, denyAnalytics } from "@/lib/analytics";

/**
 * Asks once for permission to collect usage data. Both answers weigh the
 * same, and closing the sheet means no.
 */
export function UsageConsentSheet({ visible }: { visible: boolean }) {
  const { t } = useTranslation();
  return (
    <BottomSheet
      visible={visible}
      onClose={denyAnalytics}
      heightRatio={0.5}
      closeLabel={t("settings.usage.deny")}
      header={
        <ThemedText type="h3" accessibilityRole="header" style={styles.title}>
          {t("settings.usage.question")}
        </ThemedText>
      }
    >
      <View style={styles.content}>
        <ThemedText type="body">{t("settings.usage.explanation")}</ThemedText>
        <ThemedText type="bodySmall" themeColor="textSecondary">
          {t("settings.usage.changeLater")}
        </ThemedText>

        <View style={styles.actions}>
          <Button label={t("settings.usage.allow")} variant="outline" onPress={allowAnalytics} />
          <Button label={t("settings.usage.deny")} variant="outline" onPress={denyAnalytics} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    paddingVertical: Space[3],
    textAlign: "center",
  },

  content: {
    gap: Space[3],
    paddingHorizontal: Space[4],
    paddingTop: Space[2],
  },

  actions: {
    gap: Space[3],
    marginTop: Space[2],
  },
});
