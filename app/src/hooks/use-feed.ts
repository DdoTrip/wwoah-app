import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  fetchFeedPage,
  refreshMedia,
  type FeedCursor,
  type FeedPost,
  type FeedTab,
} from "@/lib/feed";
import { applyToPost, subscribeToLoadedChanges } from "@/lib/loaded-posts";
import { classifyRequestFailure, type RequestFailure } from "@/lib/network";
import { useIsBlocked, useRemovedPosts } from "@/lib/removed-content";

export type FeedStatus = "loading" | "ready" | "error";

type FeedState = {
  key: string;
  status: FeedStatus;
  posts: FeedPost[];
  nextCursor: FeedCursor | null;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  /** Why the first page failed (status "error"). */
  loadFailure: RequestFailure | null;
  /** Why a later page failed; loaded posts stay visible. */
  loadMoreFailure: RequestFailure | null;
};

function initialState(key: string): FeedState {
  return {
    key,
    status: "loading",
    posts: [],
    nextCursor: null,
    isRefreshing: false,
    isLoadingMore: false,
    loadFailure: null,
    loadMoreFailure: null,
  };
}

/**
 * Paginated feed for one tab and viewer.
 *
 * State is keyed by tab and account, so switching either never shows data
 * that belongs to the previous one. Loaded posts are kept when a refresh or a
 * later page fails (offline: keep content visible, never fake success).
 */
export function useFeed(tab: FeedTab, viewerId: string | null) {
  const key = `${tab}:${viewerId ?? "guest"}`;
  const [state, setState] = useState<FeedState>(() => initialState(key));
  const [attempt, setAttempt] = useState(0);
  const stateRef = useRef(state);
  const isLoadingMoreRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let isActive = true;
    isLoadingMoreRef.current = false;

    fetchFeedPage({ tab, viewerId }).then(
      (page) => {
        if (isActive) {
          setState({
            ...initialState(key),
            status: "ready",
            posts: page.posts,
            nextCursor: page.nextCursor,
          });
        }
      },
      (error: unknown) => {
        if (isActive) {
          setState({
            ...initialState(key),
            status: "error",
            loadFailure: classifyRequestFailure(error),
          });
        }
      },
    );

    return () => {
      isActive = false;
    };
    // attempt re-runs the first load when the user retries.
  }, [key, tab, viewerId, attempt]);

  const loadMore = useCallback(() => {
    const snapshot = stateRef.current;

    if (
      isLoadingMoreRef.current ||
      snapshot.key !== key ||
      snapshot.status !== "ready" ||
      !snapshot.nextCursor
    ) {
      return;
    }

    isLoadingMoreRef.current = true;
    setState((previous) =>
      previous.key === key ? { ...previous, isLoadingMore: true, loadMoreFailure: null } : previous,
    );

    fetchFeedPage({ tab, viewerId, cursor: snapshot.nextCursor })
      .then(
        (page) => {
          setState((latest) => {
            if (latest.key !== key) {
              return latest;
            }

            const seen = new Set(latest.posts.map((post) => post.id));

            return {
              ...latest,
              posts: [...latest.posts, ...page.posts.filter((post) => !seen.has(post.id))],
              nextCursor: page.nextCursor,
              isLoadingMore: false,
            };
          });
        },
        (error: unknown) => {
          setState((latest) =>
            latest.key === key
              ? {
                  ...latest,
                  isLoadingMore: false,
                  loadMoreFailure: classifyRequestFailure(error),
                }
              : latest,
          );
        },
      )
      .finally(() => {
        isLoadingMoreRef.current = false;
      });
  }, [key, tab, viewerId]);

  /** Pull to refresh. Rejects on failure so the screen can say so. */
  const refresh = useCallback(async () => {
    setState((previous) => (previous.key === key ? { ...previous, isRefreshing: true } : previous));

    try {
      const page = await fetchFeedPage({ tab, viewerId });

      setState((latest) =>
        latest.key === key
          ? {
              ...initialState(key),
              status: "ready",
              posts: page.posts,
              nextCursor: page.nextCursor,
            }
          : latest,
      );
    } catch (error) {
      setState((latest) => (latest.key === key ? { ...latest, isRefreshing: false } : latest));
      throw error;
    }
  }, [key, tab, viewerId]);

  /**
   * Re-signs media that is about to expire, e.g. before playing a post.
   * `force` re-signs it anyway, e.g. when the viewer retries a failed video.
   */
  const ensureFreshMedia = useCallback(
    async (postIds: string[], options: { force?: boolean } = {}) => {
      const snapshot = stateRef.current;
      const wanted = new Set(postIds);
      const targets = snapshot.posts.filter((post) => wanted.has(post.id));

      if (snapshot.key !== key || targets.length === 0) {
        return;
      }

      const refreshed = new Map(
        (await refreshMedia(targets, options)).map((post) => [post.id, post]),
      );

      // Merge only the media fields: the viewer may have changed a post
      // (WOAH, Save) while its media was being re-signed.
      setState((latest) =>
        latest.key === key
          ? {
              ...latest,
              posts: latest.posts.map((post) => {
                const next = refreshed.get(post.id);

                return next
                  ? {
                      ...post,
                      videoUrl: next.videoUrl,
                      posterUrl: next.posterUrl,
                      mediaExpiresAt: next.mediaExpiresAt,
                    }
                  : post;
              }),
            }
          : latest,
      );
    },
    [key],
  );

  // WOAH, Save, comments and follows, made here or on another screen.
  useEffect(
    () =>
      subscribeToLoadedChanges((changedBy, change) => {
        if (changedBy === viewerId) {
          setState((latest) =>
            latest.key === key
              ? { ...latest, posts: latest.posts.map((post) => applyToPost(post, change)) }
              : latest,
          );
        }
      }),
    [key, viewerId],
  );

  /** Reads a creator from any loaded post, outside of render. */
  const getCreator = useCallback(
    (creatorId: string) => {
      const snapshot = stateRef.current;

      return snapshot.key === key
        ? snapshot.posts.find((post) => post.creator.id === creatorId)?.creator
        : undefined;
    },
    [key],
  );

  /** Reads the latest loaded version of a post, outside of render. */
  const getPost = useCallback(
    (postId: string): FeedPost | undefined => {
      const snapshot = stateRef.current;

      return snapshot.key === key ? snapshot.posts.find((post) => post.id === postId) : undefined;
    },
    [key],
  );

  const retry = useCallback(() => {
    setState((previous) => (previous.key === key ? { ...previous, status: "loading" } : previous));
    setAttempt((previous) => previous + 1);
  }, [key]);

  // Until the first load for this tab/account settles, show a clean loading state.
  const current = state.key === key ? state : initialState(key);
  const removed = useRemovedPosts();
  const isBlocked = useIsBlocked(viewerId);
  const posts = useMemo(
    () => current.posts.filter((post) => !removed.has(post.id) && !isBlocked(post.creator.id)),
    [current.posts, removed, isBlocked],
  );

  return {
    status: current.status,
    posts,
    hasMore: current.nextCursor !== null,
    isRefreshing: current.isRefreshing,
    isLoadingMore: current.isLoadingMore,
    loadFailure: current.loadFailure,
    loadMoreFailure: current.loadMoreFailure,
    loadMore,
    refresh,
    ensureFreshMedia,
    getPost,
    getCreator,
    retry,
  };
}
