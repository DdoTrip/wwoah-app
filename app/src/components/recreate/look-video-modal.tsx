import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/button";
import { BrandColors, ControlSize, Space, Typography } from "@/constants/theme";
import { setVideoMuted, useVideoMuted } from "@/hooks/use-video-muted";
import { signOriginalVideo } from "@/lib/recipe";

type LookVideoModalProps = {
  videoPath: string;
  title: string;
  onClose: () => void;
};

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; url: string };

/**
 * The original tutorial video over the Recipe or Recreate Mode. Mount it to open it: the
 * player only exists while the viewer watches, and the screen stays underneath.
 */
export function LookVideoModal({ videoPath, title, onClose }: LookVideoModalProps) {
  const { t } = useTranslation();
  const muted = useVideoMuted();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;

    signOriginalVideo(videoPath).then(
      (url) => isActive && setState({ status: "ready", url }),
      () => isActive && setState({ status: "error" }),
    );

    return () => {
      isActive = false;
    };
  }, [videoPath, attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar style="light" />
      <SafeAreaProvider style={styles.container}>
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("recreate.original.closeVideo")}
              onPress={onClose}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={24} color={BrandColors.text.inverse} />
            </Pressable>
            <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={muted ? t("common.soundOn") : t("common.soundOff")}
              onPress={() => setVideoMuted(!muted)}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons
                name={muted ? "volume-mute" : "volume-high"}
                size={22}
                color={BrandColors.text.inverse}
              />
            </Pressable>
          </View>

          {state.status === "ready" ? (
            <LookPlayer
              key={attempt}
              url={state.url}
              muted={muted}
              onError={() => setState({ status: "error" })}
            />
          ) : (
            <View style={styles.center}>
              {state.status === "loading" ? (
                <ActivityIndicator
                  size="large"
                  color={BrandColors.accent.primary}
                  accessibilityLabel={t("recreate.original.loadingVideo")}
                />
              ) : (
                <>
                  <Text style={styles.message} accessibilityRole="alert">
                    {t("recreate.original.videoFailed")}
                  </Text>
                  <Button label={t("common.tryAgain")} onPress={retry} />
                </>
              )}
            </View>
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function LookPlayer({ url, muted, onError }: { url: string; muted: boolean; onError: () => void }) {
  const { t } = useTranslation();
  const player = useVideoPlayer(url, (instance) => {
    instance.loop = true;
    instance.muted = muted;
    instance.play();
  });

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    const subscription = player.addListener("statusChange", ({ status }) => {
      if (status === "error") {
        onError();
      }
    });

    return () => subscription.remove();
  }, [player, onError]);

  return (
    <VideoView
      player={player}
      style={styles.video}
      contentFit="contain"
      nativeControls
      allowsPictureInPicture={false}
      accessibilityLabel={t("recreate.original.video")}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BrandColors.background.inverse,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[2],
    paddingHorizontal: Space[2],
  },

  iconButton: {
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    ...Typography.bodySmall,
    flex: 1,
    color: BrandColors.text.inverse,
    textAlign: "center",
  },

  video: {
    flex: 1,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    gap: Space[4],
    paddingHorizontal: Space[6],
  },

  message: {
    ...Typography.body,
    color: BrandColors.text.inverse,
    textAlign: "center",
  },

  pressed: {
    opacity: 0.6,
  },
});
