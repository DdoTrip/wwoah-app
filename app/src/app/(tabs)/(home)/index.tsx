import { Ionicons } from "@expo/vector-icons";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  type LayoutChangeEvent,
  PixelRatio,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ViewToken,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FeedError, FeedMessage, FeedNotice, FeedSkeleton } from "@/components/feed/feed-states";
import { TopScrim } from "@/components/feed/top-scrim";
import { VideoPost } from "@/components/feed/video-post";
import { UsageConsentSheet } from "@/components/usage-consent-sheet";
import { BrandColors, ControlSize, FontFamily, Space } from "@/constants/theme";
import { useAppActive } from "@/hooks/use-app-active";
import { useConnectivity } from "@/hooks/use-connectivity";
import { useFeed } from "@/hooks/use-feed";
import { socialFailureMessage, usePostActions } from "@/hooks/use-post-actions";
import { useReduceMotion } from "@/hooks/use-reduce-motion";
import { setVideoMuted, useVideoMuted } from "@/hooks/use-video-muted";
import { IS_ANALYTICS_AVAILABLE, trackVideoView } from "@/lib/analytics";
import type { FeedPost, FeedTab } from "@/lib/feed";
import { classifyRequestFailure, type RequestFailure } from "@/lib/network";
import { useUsageConsent } from "@/lib/usage-consent";
import { useAuth } from "@/providers/auth-context";

const TABS = [
  { key: "for-you", label: "feed.forYou" },
  { key: "following", label: "feed.following" },
] as const satisfies { key: FeedTab; label: string }[];

const HEADER_HEIGHT = 44;
/**
 * Back online, the connection may not carry requests yet (Android, for
 * instance, can bring up mobile data before Wi-Fi). What failed for lack of
 * a connection is retried a few times, then left to "Try again".
 */
const RECONNECT_RETRY_DELAYS_MS = [0, 2_000, 6_000];

/**
 * One video per swipe. Android's `pagingEnabled` ignores short flicks (the
 * swipe has to cross half the screen), so it snaps by interval instead. The
 * extra half pixel keeps Android from truncating the interval, which would
 * leave each video one pixel further off.
 */
function pagingProps(itemHeight: number) {
  return Platform.OS === "android"
    ? { snapToInterval: itemHeight + 0.5 / PixelRatio.get(), disableIntervalMomentum: true }
    : { pagingEnabled: true };
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const isAppActive = useAppActive();
  const muted = useVideoMuted();
  // Reduce Motion: videos never start on their own; the viewer taps to play.
  const reduceMotion = useReduceMotion();
  const connectivity = useConnectivity();
  const { user } = useAuth();

  const viewerId = user?.id ?? null;
  const isGuest = viewerId === null;

  // Set by Create after publishing: show For You from the top, fresh.
  const { published } = useLocalSearchParams<{ published?: string }>();
  const listRef = useRef<FlatList<FeedPost>>(null);
  const handledPublished = useRef<string | undefined>(undefined);

  const [tab, setTab] = useState<FeedTab>("for-you");
  const feed = useFeed(tab, viewerId);
  const { ensureFreshMedia, getPost, getCreator } = feed;

  const [itemHeight, setItemHeight] = useState(0);
  const [activePostId, setActivePostId] = useState<string | null>(null);
  // Default: the viewer paused this post. Reduce Motion: the viewer started it.
  const [toggledPostId, setToggledPostId] = useState<string | null>(null);
  const [refreshFailure, setRefreshFailure] = useState<RequestFailure | null>(null);
  // A request succeeded although the device said "offline" (the OS report
  // can be stale, e.g. in the iOS Simulator). Cleared on the next change.
  const [isReachableWhileOffline, setIsReachableWhileOffline] = useState(false);
  // When the device last came back online; schedules the reconnect retries.
  const [reconnectedAt, setReconnectedAt] = useState<number | null>(null);

  const handleRetryMedia = useCallback(
    (postId: string) => ensureFreshMedia([postId], { force: true }),
    [ensureFreshMedia],
  );

  const actions = usePostActions({
    viewerId,
    source: "feed",
    isReady: isFocused && feed.status === "ready",
    getPost,
    getCreator,
    onRetryMedia: handleRetryMedia,
  });

  // FlatList requires viewability callbacks that never change identity.
  const [viewabilityConfigCallbackPairs] = useState(() => [
    {
      viewabilityConfig: { itemVisiblePercentThreshold: 80 },
      onViewableItemsChanged: ({ viewableItems }: { viewableItems: ViewToken<FeedPost>[] }) => {
        const visible = viewableItems.find((token) => token.isViewable);

        if (visible) {
          setActivePostId(visible.item.id);
          setToggledPostId(null);
        }
      },
    },
  ]);

  const foundIndex = feed.posts.findIndex((post) => post.id === activePostId);
  const activeIndex = foundIndex === -1 ? 0 : foundIndex;
  const activePost = feed.posts[activeIndex] ?? null;
  // Comments leave the video visible, so it keeps playing behind them.
  const canPlay = isFocused && isAppActive && !actions.isGateVisible;

  // Re-sign media for the active post and its neighbours before they play.
  const nearbyIds = feed.posts
    .slice(Math.max(0, activeIndex - 1), activeIndex + 2)
    .map((post) => post.id)
    .join(",");

  useEffect(() => {
    if (nearbyIds) {
      ensureFreshMedia(nearbyIds.split(",")).catch(() => {
        // Keep the current URLs; the post shows its unavailable state if they fail.
      });
    }
  }, [nearbyIds, ensureFreshMedia]);

  // Not before the third video: first, what WWOAH is about.
  const usageConsent = useUsageConsent();
  const asksForUsageData =
    IS_ANALYTICS_AVAILABLE && usageConsent === null && isFocused && activeIndex >= 2;

  const activeId = activePost?.id ?? null;
  const activeIsResult = activePost?.isResult ?? false;

  useEffect(() => {
    if (activeId && canPlay) {
      trackVideoView(activeId, { tab, is_result: activeIsResult });
    }
  }, [activeId, canPlay, tab, activeIsResult]);

  // Back online: retry what failed for lack of a connection. Other failures
  // keep their notice until the viewer retries.
  const previousConnectivity = useRef(connectivity);
  const retryOfflineFailure = useRef(() => {});

  useEffect(() => {
    retryOfflineFailure.current = () => {
      if (feed.status === "error" && feed.loadFailure === "offline") {
        feed.retry();
      } else if (feed.loadMoreFailure === "offline") {
        feed.loadMore();
      }
    };
  });

  useEffect(() => {
    const previous = previousConnectivity.current;
    previousConnectivity.current = connectivity;

    if (previous === connectivity) {
      return;
    }

    setIsReachableWhileOffline(false);

    if (previous !== "offline" || connectivity !== "online") {
      // Offline again: drop any pending reconnect retries.
      setReconnectedAt(null);
      return;
    }

    setRefreshFailure((current) => (current === "offline" ? null : current));
    setReconnectedAt(Date.now());
  }, [connectivity]);

  // A bounded set of retries: each one only acts if an offline failure is
  // still there, and a load already in flight is never started twice.
  useEffect(() => {
    if (reconnectedAt === null) {
      return;
    }

    const timers = RECONNECT_RETRY_DELAYS_MS.map((delay) =>
      setTimeout(() => retryOfflineFailure.current(), delay),
    );

    return () => timers.forEach(clearTimeout);
  }, [reconnectedAt]);

  const isOffline = connectivity === "offline" && !isReachableWhileOffline;

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    // Whole screen pixels, so that videos do not drift from the snap points.
    setItemHeight(PixelRatio.roundToNearestPixel(event.nativeEvent.layout.height));
  }, []);

  const handleSelectTab = (next: FeedTab) => {
    setTab(next);
    setRefreshFailure(null);
  };

  const handleTogglePause = useCallback((postId: string) => {
    setToggledPostId((current) => (current === postId ? null : postId));
  }, []);

  /** Paused by the viewer, or (Reduce Motion) not started by the viewer yet. */
  const isPausedByViewer = (postId: string) =>
    reduceMotion ? toggledPostId !== postId : toggledPostId === postId;

  const handleRefresh = useCallback(async () => {
    try {
      await feed.refresh();
      setRefreshFailure(null);
      setIsReachableWhileOffline(true);
    } catch (error) {
      setRefreshFailure(classifyRequestFailure(error));
    }
  }, [feed]);

  useEffect(() => {
    if (!published || handledPublished.current === published) {
      return;
    }

    handledPublished.current = published;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });

    if (tab === "for-you") {
      handleRefresh();
    } else {
      // Switching tabs loads For You from scratch.
      setTab("for-you");
      setRefreshFailure(null);
    }
  }, [published, tab, handleRefresh]);

  const renderItem = ({ item, index }: { item: FeedPost; index: number }) => (
    <VideoPost
      post={item}
      height={itemHeight}
      shouldMountPlayer={Math.abs(index - activeIndex) <= 1}
      shouldPlay={index === activeIndex && canPlay && !isPausedByViewer(item.id)}
      isPausedByViewer={isPausedByViewer(item.id)}
      muted={muted}
      viewerId={viewerId}
      isOwnPost={item.creator.id === viewerId}
      bottomInset={0}
      onTogglePause={handleTogglePause}
      {...actions.videoPostHandlers}
    />
  );

  const renderBody = () => {
    // Guests can open Following; it explains why it is empty instead of
    // jumping straight to sign in.
    if (tab === "following" && isGuest) {
      return (
        <FeedMessage
          title={t("feed.guest.title")}
          message={t("feed.guest.message")}
          actionLabel={t("feed.guest.action")}
          onAction={() => actions.openGate()}
        />
      );
    }

    if (feed.status === "loading") {
      return <FeedSkeleton />;
    }

    if (feed.status === "error") {
      return <FeedError failure={isOffline ? "offline" : feed.loadFailure} onRetry={feed.retry} />;
    }

    if (feed.posts.length === 0) {
      return tab === "following" ? (
        <FeedMessage
          title={t("feed.emptyFollowing.title")}
          message={t("feed.emptyFollowing.message")}
          actionLabel={t("feed.emptyFollowing.action")}
          onAction={() => router.navigate("/discover")}
        />
      ) : (
        <FeedMessage
          title={t("feed.empty.title")}
          message={t("feed.empty.message")}
          actionLabel={t("feed.empty.action")}
          onAction={feed.retry}
        />
      );
    }

    if (itemHeight === 0) {
      return null;
    }

    return (
      <FlatList
        ref={listRef}
        key={`${tab}:${viewerId ?? "guest"}`}
        data={feed.posts}
        keyExtractor={(post) => post.id}
        renderItem={renderItem}
        extraData={{
          activeIndex,
          canPlay,
          toggledPostId,
          reduceMotion,
          muted,
          itemHeight,
          isGuest,
        }}
        {...pagingProps(itemHeight)}
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        getItemLayout={(_, index) => ({ length: itemHeight, offset: itemHeight * index, index })}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
        viewabilityConfigCallbackPairs={viewabilityConfigCallbackPairs}
        onEndReached={feed.loadMore}
        onEndReachedThreshold={2}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefreshing}
            onRefresh={handleRefresh}
            tintColor={BrandColors.text.inverse}
            progressViewOffset={insets.top + HEADER_HEIGHT}
          />
        }
      />
    );
  };

  // Over loaded videos only: a failure never hides what is already there.
  const renderNotice = () => {
    if (feed.posts.length === 0 || (tab === "following" && isGuest)) {
      return null;
    }

    const top = insets.top + HEADER_HEIGHT + Space[2];

    // The most recent thing the viewer did comes first.
    if (actions.failure) {
      return (
        <FeedNotice
          icon={
            actions.failure.failure === "offline" ? "cloud-offline-outline" : "alert-circle-outline"
          }
          message={socialFailureMessage(t, actions.failure)}
          top={top}
        />
      );
    }

    // The device reports no connection: say so until it comes back
    // (reconnecting retries on its own) or a manual retry gets through.
    if (isOffline) {
      return (
        <FeedNotice
          icon="cloud-offline-outline"
          message={t("feed.offlineNotice")}
          top={top}
          actionLabel={t("common.tryAgain")}
          onAction={handleRefresh}
        />
      );
    }

    const failure = feed.loadMoreFailure ?? refreshFailure;

    if (!failure) {
      return null;
    }

    // Retry whatever failed; a success clears the notice.
    const retry = feed.loadMoreFailure ? feed.loadMore : handleRefresh;

    if (failure === "offline") {
      return (
        <FeedNotice
          icon="cloud-offline-outline"
          message={t("feed.offlineNotice")}
          top={top}
          actionLabel={t("common.tryAgain")}
          onAction={retry}
        />
      );
    }

    return (
      <FeedNotice
        icon="alert-circle-outline"
        message={feed.loadMoreFailure ? t("feed.loadMoreFailed") : t("feed.refreshFailed")}
        top={top}
        actionLabel={t("common.tryAgain")}
        onAction={retry}
      />
    );
  };

  return (
    <View style={styles.container} onLayout={handleLayout}>
      {isFocused && <StatusBar style="light" />}

      {renderBody()}

      <TopScrim />
      <View pointerEvents="box-none" style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map(({ key, label: labelKey }) => {
            const label = t(labelKey);
            const isSelected = key === tab;

            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSelected }}
                onPress={() => handleSelectTab(key)}
                style={styles.tab}
              >
                <Text style={[styles.tabLabel, isSelected && styles.tabLabelSelected]}>
                  {label}
                </Text>
                <View style={[styles.tabIndicator, isSelected && styles.tabIndicatorSelected]} />
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={muted ? t("common.soundOn") : t("common.soundOff")}
          onPress={() => setVideoMuted(!muted)}
          style={({ pressed }) => [
            styles.soundButton,
            { top: insets.top },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={muted ? "volume-mute" : "volume-high"}
            size={22}
            color={BrandColors.text.inverse}
          />
        </Pressable>
      </View>

      {renderNotice()}

      {actions.sheets}
      <UsageConsentSheet visible={asksForUsageData} />
    </View>
  );
}

const TEXT_SHADOW = {
  textShadowColor: "rgba(0, 0, 0, 0.5)",
  textShadowRadius: 3,
} as const;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BrandColors.background.inverse,
  },

  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },

  tabs: {
    height: HEADER_HEIGHT,
    flexDirection: "row",
    justifyContent: "center",
    gap: Space[4],
  },

  tab: {
    minWidth: ControlSize.minTouchTarget,
    height: HEADER_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[1],
  },

  tabLabel: {
    color: "rgba(255, 255, 255, 0.7)",
    fontFamily: FontFamily.heading,
    fontSize: 16,
    lineHeight: 22,
    ...TEXT_SHADOW,
  },

  tabLabelSelected: {
    color: BrandColors.text.inverse,
  },

  tabIndicator: {
    width: 20,
    height: 3,
    marginTop: Space[1],
    borderRadius: 2,
    backgroundColor: "transparent",
  },

  tabIndicatorSelected: {
    backgroundColor: BrandColors.accent.primary,
  },

  soundButton: {
    position: "absolute",
    right: Space[2],
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  pressed: {
    opacity: 0.6,
  },
});
