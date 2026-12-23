import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { BrandColors, Radius, Space, Typography } from "@/constants/theme";

export function UploadProgress({
  fraction,
  labelColor,
}: {
  fraction: number | null;
  labelColor: string;
}) {
  const { t } = useTranslation();
  const percent = Math.round((fraction ?? 0) * 100);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t("common.video.uploading")}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={styles.progress}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
      <Text style={[styles.label, { color: labelColor }]}>
        {t("common.video.uploadingPercent", { percent })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  progress: {
    gap: Space[2],
  },

  track: {
    height: 6,
    overflow: "hidden",
    borderRadius: Radius.full,
    backgroundColor: BrandColors.accent.subtle,
  },

  fill: {
    height: "100%",
    borderRadius: Radius.full,
    backgroundColor: BrandColors.accent.primary,
  },

  label: {
    ...Typography.caption,
    textAlign: "center",
  },
});
