import { useCallback, useEffect, useRef, useState } from "react";

import { type FeedCreator, type FeedPost, fetchPost, refreshMedia } from "@/lib/feed";
import { applyToPost, subscribeToLoadedChanges } from "@/lib/loaded-posts";
import { classifyRequestFailure, type RequestFailure } from "@/lib/network";

type PostState = {
  key: string;
  status: "loading" | "ready" | "error";
  /** Null when ready: deleted, or not visible to this viewer. */
  post: FeedPost | null;
  failure: RequestFailure | null;
};

/** One post with the viewer's own state, kept in step with the other screens. */
export function usePost(postId: string, viewerId: string | null) {
  const key = `${postId}:${viewerId ?? "guest"}`;
  const [state, setState] = useState<PostState>({
    key,
    status: "loading",
    post: null,
    failure: null,
  });
  const [attempt, setAttempt] = useState(0);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let isActive = true;

    fetchPost(postId, viewerId).then(
      (post) => isActive && setState({ key, status: "ready", post, failure: null }),
      (error: unknown) =>
        isActive &&
        setState({ key, status: "error", post: null, failure: classifyRequestFailure(error) }),
    );

    return () => {
      isActive = false;
    };
  }, [key, postId, viewerId, attempt]);

  useEffect(
    () =>
      subscribeToLoadedChanges((changedBy, change) => {
        if (changedBy === viewerId) {
          setState((latest) =>
            latest.key === key && latest.post
              ? { ...latest, post: applyToPost(latest.post, change) }
              : latest,
          );
        }
      }),
    [key, viewerId],
  );

  const readPost = useCallback(
    () => (stateRef.current.key === key ? (stateRef.current.post ?? undefined) : undefined),
    [key],
  );

  const getPost = useCallback(
    (id: string): FeedPost | undefined => {
      const post = readPost();

      return post?.id === id ? post : undefined;
    },
    [readPost],
  );

  const getCreator = useCallback(
    (creatorId: string): FeedCreator | undefined => {
      const creator = readPost()?.creator;

      return creator?.id === creatorId ? creator : undefined;
    },
    [readPost],
  );

  /** Re-signs the media if it is about to expire, or always with `force`. */
  const ensureFreshMedia = useCallback(
    async (options: { force?: boolean } = {}) => {
      const post = readPost();

      if (!post) {
        return;
      }

      const [next] = await refreshMedia([post], options);

      setState((latest) =>
        latest.key === key && latest.post
          ? {
              ...latest,
              post: {
                ...latest.post,
                videoUrl: next.videoUrl,
                posterUrl: next.posterUrl,
                mediaExpiresAt: next.mediaExpiresAt,
              },
            }
          : latest,
      );
    },
    [key, readPost],
  );

  const retry = useCallback(() => {
    setState({ key, status: "loading", post: null, failure: null });
    setAttempt((value) => value + 1);
  }, [key]);

  const current: PostState =
    state.key === key ? state : { key, status: "loading", post: null, failure: null };

  return {
    status: current.status,
    post: current.post,
    failure: current.failure,
    getPost,
    getCreator,
    ensureFreshMedia,
    retry,
  };
}
