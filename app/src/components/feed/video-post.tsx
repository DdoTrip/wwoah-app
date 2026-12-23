import { Ionicons } from "@expo/vector-icons";
import { useEvent } from "expo";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import type { TFunction } from "i18next";
import { memo, type ReactNode, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { CreatorIdentity } from "@/components/feed/creator-identity";
import { VideoUnavailable } from "@/components/feed/feed-states";
import { RailAction } from "@/components/feed/rail-action";
import { RecreateCta } from "@/components/feed/recreate-cta";
import { WoahAction } from "@/components/feed/woah-action";
import { BrandColors, FontFamily, Radius, Space, Typography } from "@/constants/theme";
import type { FeedPost } from "@/lib/feed";
import { difficultyLabel, lookTitle } from "@/lib/format";
import type { SocialKind } from "@/lib/pending-social-action";
import { useRecreateAttempt } from "@/lib/recreate-store";
import { recreateState, type RecreateState } from "@/lib/recreations";

function Poster({ uri }: { uri: string | null }) {
  if (!uri) {
    return null;
  }

  return (
    <Image
      source={{ uri }}
      contentFit="cover"
      style={StyleSheet.absoluteFill}
      transition={0}
      accessible={false}
    />
  );
}

type PostPlayerProps = {
  uri: string;
  posterUrl: string | null;
  shouldPlay: boolean;
  muted: boolean;
  onError: (uri: string) => void;
};

/**
 * Owns one native player. Mounted only for the active post and its
 * neighbours, so at most three players exist; unmounting releases it.
 * The poster covers the view until the first frame of every mount.
 */
export function PostPlayer({ uri, posterUrl, shouldPlay, muted, onError }: PostPlayerProps) {
  // Pin the URL used to create the player: a re-signed URL for the same
  // object must not tear down a video that is already loaded or playing.
  const [source] = useState(uri);
  const [hasFirstFrame, setHasFirstFrame] = useState(false);
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    if (shouldPlay) {
      player.play();
    } else {
      player.pause();
    }
  }, [player, shouldPlay]);

  useEffect(() => {
    if (status === "error") {
      onError(source);
    }
  }, [status, onError, source]);

  return (
    <>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        allowsPictureInPicture={false}
        onFirstFrameRender={() => setHasFirstFrame(true)}
        accessible={false}
      />
      {!hasFirstFrame && <Poster uri={posterUrl} />}
    </>
  );
}

export type VideoPostProps = {
  post: FeedPost;
  height: number;
  /** Mount a native player (active post and its neighbours). */
  shouldMountPlayer: boolean;
  /** Active, focused, app in foreground and not paused by the viewer. */
  shouldPlay: boolean;
  isPausedByViewer: boolean;
  muted: boolean;
  viewerId: string | null;
  isOwnPost: boolean;
  /** Space reserved at the bottom (e.g. for the tab bar when it overlaps). */
  bottomInset: number;
  onTogglePause: (postId: string) => void;
  onOpenRecipe: (postId: string) => void;
  /** The tutorial, the viewer's state in it and their Result, if published. */
  onRecreate: (postId: string, state: RecreateState, resultPostId: string | null) => void;
  /** WOAH or Save; the screen opens the AuthGate for guests. */
  onSocialToggle: (kind: SocialKind, postId: string) => void;
  /** Follow button; the screen decides follow, unfollow or cancel request. */
  onFollowPress: (creatorId: string) => void;
  /** Opens the comments sheet (guests can read; writing needs an account). */
  onOpenComments: (postId: string) => void;
  onOpenProfile: (creatorId: string) => void;
  onShare: (post: FeedPost) => void;
  /** Report the video or block its creator; not offered on the viewer's own. */
  onMore: (post: FeedPost) => void;
  /** Re-signs this post's media before the viewer retries a failed video. */
  onRetryMedia: (postId: string) => Promise<void>;
  /** Replaces the Recreate button, e.g. on the viewer's own Result. */
  footer?: ReactNode;
};

function recipeSummary(t: TFunction, post: FeedPost): string | null {
  if (!post.recipe) {
    return null;
  }

  const parts = [t("feed.post.recipe")];

  if (post.recipe.minutes) {
    parts.push(t("common.minutes", { value: post.recipe.minutes }));
  }

  const difficulty = difficultyLabel(t, post.difficulty);

  if (difficulty) {
    parts.push(difficulty);
  }

  if (post.recipe.stepCount > 0) {
    parts.push(t("common.steps", { count: post.recipe.stepCount }));
  }

  return parts.join(" · ");
}

function VideoPostComponent({
  post,
  height,
  shouldMountPlayer,
  shouldPlay,
  isPausedByViewer,
  muted,
  viewerId,
  isOwnPost,
  bottomInset,
  onTogglePause,
  onOpenRecipe,
  onRecreate,
  onSocialToggle,
  onFollowPress,
  onOpenComments,
  onOpenProfile,
  onShare,
  onMore,
  onRetryMedia,
  footer,
}: VideoPostProps) {
  const { t } = useTranslation();
  // Keyed by URL: a refresh that re-signs the video gives playback another try.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const hasPlaybackError = failedUrl !== null && failedUrl === post.videoUrl;
  // Bumped on retry so a fresh native player is created.
  const [playerAttempt, setPlayerAttempt] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = useCallback(() => {
    setIsRetrying(true);

    // Whether or not re-signing works, give the player one more try: if the
    // network is still down it fails again and this state comes back.
    onRetryMedia(post.id)
      .catch(() => undefined)
      .finally(() => {
        setFailedUrl(null);
        setPlayerAttempt((attempt) => attempt + 1);
        setIsRetrying(false);
      });
  }, [onRetryMedia, post.id]);

  const isUnavailable = !post.videoUrl || hasPlaybackError;
  const showPlayer = shouldMountPlayer && !isUnavailable;
  const summary = recipeSummary(t, post);
  const origin = post.resultOf;
  const originTitle = origin ? lookTitle(t, origin.caption) : "";
  const signInHint = viewerId === null ? t("common.hints.opensSignIn") : undefined;
  // A Result offers its original tutorial, so the attempt is for that one.
  const tutorialId = origin?.postId ?? post.id;
  const attempt = useRecreateAttempt(viewerId, tutorialId) ?? null;
  const ctaState = recreateState(attempt);
  const stepCount = post.recipe?.stepCount ?? 0;

  return (
    <View style={[styles.container, { height }]}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => onTogglePause(post.id)}
        accessibilityRole="button"
        accessibilityLabel={isPausedByViewer ? t("feed.post.play") : t("feed.post.pause")}
        disabled={isUnavailable}
      >
        {showPlayer ? (
          <PostPlayer
            key={playerAttempt}
            uri={post.videoUrl!}
            posterUrl={post.posterUrl}
            shouldPlay={shouldPlay}
            muted={muted}
            onError={setFailedUrl}
          />
        ) : (
          <Poster uri={post.posterUrl} />
        )}

        {isPausedByViewer && !isUnavailable && (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
            <Ionicons name="play" size={64} color="rgba(255, 255, 255, 0.85)" />
          </View>
        )}
      </Pressable>

      <View pointerEvents="none" style={styles.scrim} />

      {isUnavailable && <VideoUnavailable isRetrying={isRetrying} onRetry={handleRetry} />}

      <View
        pointerEvents="box-none"
        style={[styles.overlay, { paddingBottom: bottomInset + Space[4] }]}
      >
        <View pointerEvents="box-none" style={styles.overlayRow}>
          <View pointerEvents="box-none" style={styles.info}>
            {post.isResult && (
              <View style={styles.resultTag}>
                <Text style={styles.resultTagLabel}>{t("feed.post.resultTag")}</Text>
              </View>
            )}

            <CreatorIdentity
              creator={post.creator}
              showFollow={!isOwnPost}
              onFollow={() => onFollowPress(post.creator.id)}
              onOpenProfile={() => onOpenProfile(post.creator.id)}
              followAccessibilityHint={signInHint}
            />

            {post.caption && (
              <Text style={styles.caption} numberOfLines={2}>
                {post.caption}
              </Text>
            )}

            {origin ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  origin.creatorUsername
                    ? t("feed.post.recreatedFromLabel", {
                        handle: `@${origin.creatorUsername}`,
                        title: originTitle,
                      })
                    : t("feed.post.recreatedFromOriginalLabel", { title: originTitle })
                }
                accessibilityHint={t("common.hints.opensOriginalRecipe")}
                onPress={() => onOpenRecipe(origin.postId)}
                style={({ pressed }) => [styles.originCard, pressed && styles.pressed]}
              >
                <Ionicons name="sparkles-outline" size={16} color={BrandColors.text.inverse} />
                <Text style={styles.originText} numberOfLines={1}>
                  {t("feed.post.recreatedFrom")}{" "}
                  <Text style={styles.originHandle}>
                    {origin.creatorUsername
                      ? `@${origin.creatorUsername}`
                      : t("feed.post.original")}
                  </Text>
                  {` · ${originTitle}`}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={BrandColors.text.inverse} />
              </Pressable>
            ) : post.isResult ? (
              <Text style={styles.caption}>{t("feed.post.originalGone")}</Text>
            ) : (
              summary && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={summary}
                  accessibilityHint={t("feed.post.recipeHint")}
                  onPress={() => onOpenRecipe(post.id)}
                  style={({ pressed }) => [styles.recipeRow, pressed && styles.pressed]}
                >
                  <Text style={styles.recipeText} numberOfLines={1}>
                    {summary}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={BrandColors.text.inverse} />
                </Pressable>
              )
            )}
          </View>

          <View style={styles.rail}>
            <WoahAction
              count={post.woahCount}
              active={post.viewerHasWoah}
              onPress={() => onSocialToggle("woah", post.id)}
              accessibilityHint={signInHint}
            />
            <RailAction
              icon="chatbubble-ellipses-outline"
              label={t("feed.post.comments")}
              count={post.commentCount}
              onPress={() => onOpenComments(post.id)}
              accessibilityHint={t("feed.post.commentsHint")}
            />
            <RailAction
              icon="bookmark-outline"
              activeIcon="bookmark"
              label={post.viewerHasSaved ? t("feed.post.saved") : t("feed.post.save")}
              active={post.viewerHasSaved}
              onPress={() => onSocialToggle("save", post.id)}
              accessibilityHint={signInHint}
            />
            <RailAction
              icon="arrow-redo-outline"
              label={t("feed.post.share")}
              onPress={() => onShare(post)}
            />
            {!isOwnPost && (
              <RailAction
                icon="ellipsis-horizontal"
                label={t("common.more")}
                onPress={() => onMore(post)}
                accessibilityHint={t("feed.post.moreHint")}
              />
            )}
          </View>
        </View>

        {footer ??
          ((origin || post.recipe) && (
            <RecreateCta
              state={ctaState}
              label={origin && ctaState === "not_started" ? t("feed.cta.recreateThis") : undefined}
              progress={
                attempt && ctaState === "in_progress" && stepCount > 0
                  ? { step: Math.min(attempt.currentStep, stepCount), total: stepCount }
                  : undefined
              }
              accessibilityHint={t(`feed.ctaHints.${ctaState}`)}
              onPress={() => onRecreate(tutorialId, ctaState, attempt?.resultPostId ?? null)}
            />
          ))}
      </View>
    </View>
  );
}

export const VideoPost = memo(VideoPostComponent);

const TEXT_SHADOW = {
  textShadowColor: "rgba(0, 0, 0, 0.5)",
  textShadowRadius: 3,
} as const;

const styles = StyleSheet.create({
  container: {
    width: "100%",
    overflow: "hidden",
    backgroundColor: BrandColors.background.inverse,
  },

  center: {
    alignItems: "center",
    justifyContent: "center",
  },

  scrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "50%",
    experimental_backgroundImage:
      "linear-gradient(to bottom, rgba(11, 11, 11, 0) 0%, rgba(11, 11, 11, 0.75) 100%)",
  },

  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Space[4],
    gap: Space[4],
  },

  overlayRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: Space[3],
  },

  info: {
    flex: 1,
    gap: Space[2],
  },

  rail: {
    alignItems: "center",
    gap: Space[3],
  },

  resultTag: {
    alignSelf: "flex-start",
    paddingHorizontal: Space[2],
    paddingVertical: 2,
    borderRadius: Radius.sm,
    backgroundColor: BrandColors.accent.subtle,
  },

  resultTagLabel: {
    ...Typography.meta,
    color: BrandColors.text.primary,
    letterSpacing: 0.6,
  },

  caption: {
    ...Typography.bodySmall,
    ...TEXT_SHADOW,
    color: BrandColors.text.inverse,
  },

  recipeRow: {
    minHeight: 44,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: Space[1],
    maxWidth: "100%",
  },

  recipeText: {
    flexShrink: 1,
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.meta,
    fontSize: 13,
    lineHeight: 18,
    ...TEXT_SHADOW,
  },

  originCard: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[2],
    paddingHorizontal: Space[3],
    borderRadius: Radius.md,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },

  originText: {
    flex: 1,
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
  },

  originHandle: {
    fontFamily: FontFamily.meta,
  },

  pressed: {
    opacity: 0.7,
  },
});
