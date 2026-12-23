import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { BrandColors, Radius } from "@/constants/theme";
import { useReduceMotion } from "@/hooks/use-reduce-motion";

type VideoPreviewProps = {
  uri: string;
  width: number;
  /** The file cannot be played, e.g. the system cleared it from the phone. */
  onError?: () => void;
};

/** Muted, looping preview. Reduce Motion: starts paused. */
export function VideoPreview({ uri, width, onError }: VideoPreviewProps) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });

  useEffect(() => {
    if (reduceMotion) {
      player.pause();
    } else {
      player.play();
    }
  }, [player, reduceMotion]);

  useEffect(() => {
    const subscription = player.addListener("statusChange", ({ status }) => {
      if (status === "error") {
        onError?.();
      }
    });

    return () => subscription.remove();
  }, [player, onError]);

  return (
    <View
      style={[styles.preview, { width }]}
      accessible
      accessibilityLabel={t("common.video.preview")}
    >
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  preview: {
    aspectRatio: 9 / 16,
    overflow: "hidden",
    borderRadius: Radius.md,
    backgroundColor: BrandColors.background.inverse,
  },
});
