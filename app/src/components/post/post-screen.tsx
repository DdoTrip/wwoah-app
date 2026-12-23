import { Image } from "expo-image";
import { useIsFocused, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FeedError, FeedMessage, FeedNotice, FeedSkeleton } from "@/components/feed/feed-states";
import { TopScrim } from "@/components/feed/top-scrim";
import { VideoPost } from "@/components/feed/video-post";
import { ResultHeader } from "@/components/result/result-header";
import { BrandColors, Radius, Space, Typography } from "@/constants/theme";
import { useAppActive } from "@/hooks/use-app-active";
import { useGoHome } from "@/hooks/use-go-home";
import { usePost } from "@/hooks/use-post";
import { socialFailureMessage, usePostActions } from "@/hooks/use-post-actions";
import { useReduceMotion } from "@/hooks/use-reduce-motion";
import { setVideoMuted, useVideoMuted } from "@/hooks/use-video-muted";
import { trackVideoView } from "@/lib/analytics";
import type { FeedPost } from "@/lib/feed";
import { classifyRequestFailure } from "@/lib/network";
import { useIsBlocked, useRemovedPosts } from "@/lib/removed-content";
import { deleteOwnPost } from "@/lib/results";
import { useAuth } from "@/providers/auth-context";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const woahLips = require("@/assets/images/woah-lips.png");

const HEADER_HEIGHT = 52;
const BANNER_VISIBLE_MS = 6_000;

type PostScreenProps = {
  postId: string;
  /**
   * Opened from a Recipe, over it and over the tabs: Back returns to that
   * Recipe. Everywhere else a video lives inside a tab.
   */
  overRecipe?: boolean;
  /** The viewer has just published this Result. */
  isJustPublished?: boolean;
  /** Open the comments on arrival, e.g. from Activity. */
  opensComments?: boolean;
};

/** One video on its own, tutorial or Result, with the same actions as the feed. */
export function PostScreen({
  postId,
  overRecipe = false,
  isJustPublished = false,
  opensComments = false,
}: PostScreenProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const goHome = useGoHome();
  const tab = (useSegments() as string[])[1];
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const isAppActive = useAppActive();
  const reduceMotion = useReduceMotion();
  const muted = useVideoMuted();
  const { user } = useAuth();
  const viewerId = user?.id ?? null;

  const { status, post, failure, getPost, getCreator, ensureFreshMedia, retry } = usePost(
    postId,
    viewerId,
  );
  const isCreatorBlocked = useIsBlocked(viewerId)(post?.creator.id ?? "");
  const isRemoved = useRemovedPosts().has(postId) || isCreatorBlocked;

  const [height, setHeight] = useState(0);
  // Default: the viewer paused it. Reduce Motion: the viewer started it.
  const [isToggled, setIsToggled] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isPaused = reduceMotion ? !isToggled : isToggled;

  const handleRetryMedia = useCallback(() => ensureFreshMedia({ force: true }), [ensureFreshMedia]);

  const actions = usePostActions({
    viewerId,
    source: "post",
    isReady: isFocused && status === "ready",
    overTabs: overRecipe,
    getPost,
    getCreator,
    onRetryMedia: handleRetryMedia,
  });
  const { onOpenComments, onOpenRecipe } = actions.videoPostHandlers;

  const isReady = status === "ready" && post !== null && !isRemoved;
  const isResult = isReady && post.isResult;
  const isOwn = isReady && post.creator.id === viewerId;
  const isOwnResult = isOwn && post.isResult;
  const canPlay = isFocused && isAppActive && !actions.isGateVisible;

  useEffect(() => {
    if (isReady && canPlay) {
      trackVideoView(postId, { tab: "post", is_result: isResult });
    }
  }, [isReady, canPlay, postId, isResult]);

  // Back on this screen after a while: the signed video may have expired.
  useEffect(() => {
    if (isReady && canPlay) {
      ensureFreshMedia().catch(() => undefined);
    }
  }, [isReady, canPlay, ensureFreshMedia]);

  const hasOpenedComments = useRef(false);

  useEffect(() => {
    if (opensComments && isReady && !hasOpenedComments.current) {
      hasOpenedComments.current = true;
      onOpenComments(postId);
    }
  }, [opensComments, isReady, postId, onOpenComments]);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const keepDiscovering = () => {
    const isInDiscoveryTab = tab === "(home)" || tab === "(discover)";

    if ((overRecipe || isInDiscoveryTab) && router.canDismiss()) {
      router.dismissAll();
    } else if (overRecipe) {
      router.replace("/");
    } else {
      goHome();
    }
  };

  const handleDelete = async (ownPost: FeedPost) => {
    if (!viewerId) {
      return;
    }

    setIsDeleting(true);

    try {
      await deleteOwnPost(viewerId, ownPost);
      goBack();
    } catch (error) {
      setIsDeleting(false);
      Alert.alert(
        ownPost.isResult ? t("result.deleteFailed") : t("feed.video.deleteFailed"),
        classifyRequestFailure(error) === "offline"
          ? t("common.errors.offline")
          : t("common.tryAgainSoon"),
      );
    }
  };

  const confirmDelete = (ownPost: FeedPost) => {
    const [title, message] = !ownPost.isResult
      ? [t("feed.video.deleteTitle"), t("feed.video.deleteMessage")]
      : [
          t("result.deleteTitle"),
          ownPost.resultOf ? t("result.deleteMessageLinked") : t("result.deleteMessage"),
        ];

    Alert.alert(title, message, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => void handleDelete(ownPost),
      },
    ]);
  };

  const renderBody = () => {
    if (status === "loading") {
      return <FeedSkeleton />;
    }

    if (status === "error") {
      return <FeedError failure={failure} onRetry={retry} />;
    }

    if (!isReady) {
      return (
        <FeedMessage
          title={t("feed.video.unavailable")}
          message={isCreatorBlocked ? t("feed.video.blocked") : t("feed.video.gone")}
          actionLabel={t("common.keepDiscovering")}
          onAction={keepDiscovering}
        />
      );
    }

    if (height === 0) {
      return null;
    }

    const originalId = post.resultOf?.postId;

    return (
      <VideoPost
        post={post}
        height={height}
        shouldMountPlayer
        shouldPlay={canPlay && !isPaused}
        isPausedByViewer={isPaused}
        muted={muted}
        viewerId={viewerId}
        isOwnPost={isOwn}
        bottomInset={overRecipe ? insets.bottom : 0}
        onTogglePause={() => setIsToggled((value) => !value)}
        {...actions.videoPostHandlers}
        footer={
          isOwnResult && originalId ? (
            <View style={styles.actions}>
              <ActionButton
                label={t("result.backToOriginal")}
                accessibilityLabel={t("result.backToOriginalLabel")}
                isOutline
                onPress={() => onOpenRecipe(originalId)}
              />
              <ActionButton label={t("common.keepDiscovering")} onPress={keepDiscovering} />
            </View>
          ) : undefined
        }
      />
    );
  };

  return (
    <View
      style={styles.container}
      onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}
    >
      {isFocused && <StatusBar style="light" />}
      {renderBody()}

      {isReady && <TopScrim />}
      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top }]}>
        <ResultHeader
          title={isOwnResult ? t("result.yours") : ""}
          onBack={goBack}
          actions={
            isReady
              ? [
                  {
                    icon: muted ? "volume-mute" : "volume-high",
                    label: muted ? t("common.soundOn") : t("common.soundOff"),
                    onPress: () => setVideoMuted(!muted),
                  },
                  ...(isOwn
                    ? [
                        {
                          icon: "trash-outline" as const,
                          label: isResult ? t("result.delete") : t("feed.video.delete"),
                          onPress: () => confirmDelete(post),
                          disabled: isDeleting,
                        },
                      ]
                    : []),
                ]
              : []
          }
        />
        {isJustPublished && isOwnResult && <PublishedBanner />}
      </View>

      {actions.failure && (
        <FeedNotice
          icon={
            actions.failure.failure === "offline" ? "cloud-offline-outline" : "alert-circle-outline"
          }
          message={socialFailureMessage(t, actions.failure)}
          top={insets.top + HEADER_HEIGHT + Space[2]}
        />
      )}

      {actions.sheets}
    </View>
  );
}

/** Success feedback right after publishing; it leaves on its own. */
function PublishedBanner() {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(false), BANNER_VISIBLE_MS);

    return () => clearTimeout(timer);
  }, []);

  if (!isVisible) {
    return null;
  }

  return (
    <View
      style={styles.banner}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Image
        source={woahLips}
        tintColor={BrandColors.accent.primary}
        contentFit="contain"
        style={styles.lips}
        accessible={false}
      />
      <View style={styles.bannerText}>
        <Text style={styles.bannerTitle}>{t("result.published")}</Text>
        <Text style={styles.bannerMessage}>{t("result.publishedMessage")}</Text>
      </View>
    </View>
  );
}

function ActionButton({
  label,
  accessibilityLabel = label,
  isOutline = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  isOutline?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isOutline ? styles.outline : styles.primary,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonLabel, isOutline && styles.outlineLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BrandColors.background.inverse,
  },

  top: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },

  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
    marginHorizontal: Space[4],
    paddingHorizontal: Space[4],
    paddingVertical: Space[2],
    borderRadius: Radius.lg,
    backgroundColor: BrandColors.background.primary,
  },

  lips: {
    width: 34,
    height: 20,
  },

  bannerText: {
    flex: 1,
  },

  bannerTitle: {
    ...Typography.button,
    color: BrandColors.text.primary,
  },

  bannerMessage: {
    ...Typography.caption,
    color: BrandColors.text.secondary,
  },

  actions: {
    flexDirection: "row",
    gap: Space[2],
  },

  button: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[2],
    borderRadius: Radius.full,
  },

  primary: {
    backgroundColor: BrandColors.accent.primary,
  },

  outline: {
    borderWidth: 1.5,
    borderColor: BrandColors.text.inverse,
  },

  buttonLabel: {
    ...Typography.button,
    color: BrandColors.text.primary,
    textAlign: "center",
  },

  outlineLabel: {
    color: BrandColors.text.inverse,
  },

  pressed: {
    opacity: 0.7,
  },
});
