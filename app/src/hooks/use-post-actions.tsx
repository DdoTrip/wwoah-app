import { useRouter } from "expo-router";
import type { TFunction } from "i18next";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Share } from "react-native";

import { AuthGateSheet } from "@/components/auth-gate-sheet";
import { CommentsSheet } from "@/components/feed/comments-sheet";
import { SafetySheet } from "@/components/safety/safety-sheet";
import { useFollowActions } from "@/hooks/use-follow-actions";
import { type SocialActionFailure, useSocialActions } from "@/hooks/use-social-actions";
import i18n from "@/i18n";
import { track } from "@/lib/analytics";
import type { FeedCreator, FeedPost } from "@/lib/feed";
import { lookTitle } from "@/lib/format";
import { sendLoadedChange } from "@/lib/loaded-posts";
import { openPost, openProfile } from "@/lib/open-content";
import {
  type PendingSocialAction,
  setPendingSocialAction,
  type SocialKind,
  takePendingSocialAction,
} from "@/lib/pending-social-action";
import type { RecreateState } from "@/lib/recreations";
import { resultHref } from "@/lib/results";
import type { SafetyTarget } from "@/lib/safety";

const ACTION_FAILURE_VISIBLE_MS = 4_000;

export function socialFailureMessage(
  t: TFunction,
  { kind, active, failure }: SocialActionFailure,
): string {
  const action = t(`feed.failures.${kind}${active ? "On" : "Off"}`);

  return t(failure === "offline" ? "feed.failures.offline" : "feed.failures.retry", { action });
}

/** A failed action, shown for a few seconds. */
export function useActionFailure() {
  const [failure, setFailure] = useState<SocialActionFailure | null>(null);

  useEffect(() => {
    if (!failure) {
      return;
    }

    const timer = setTimeout(() => setFailure(null), ACTION_FAILURE_VISIBLE_MS);

    return () => clearTimeout(timer);
  }, [failure]);

  return [failure, setFailure] as const;
}

/** Unfollowing loses something the viewer chose, so it asks first. */
export function confirmUnfollow(username: string | null | undefined, onConfirm: () => void): void {
  const title = username
    ? i18n.t("common.follow.unfollowTitle", { handle: `@${username}` })
    : i18n.t("common.follow.unfollowTitleUnknown");

  Alert.alert(title, undefined, [
    { text: i18n.t("common.cancel"), style: "cancel" },
    { text: i18n.t("common.follow.unfollow"), style: "destructive", onPress: onConfirm },
  ]);
}

type Options = {
  viewerId: string | null;
  source: "feed" | "post";
  /** Focused and with its posts loaded: it can finish what a guest asked for. */
  isReady: boolean;
  /** The screen is a modal over the tabs. */
  overTabs?: boolean;
  getPost: (postId: string) => FeedPost | undefined;
  getCreator: (creatorId: string) => FeedCreator | undefined;
  onRetryMedia: (postId: string) => Promise<void>;
};

/**
 * Everything a viewer can do on a VideoPost, shared by the feed and the
 * video screen, with the sheets it needs. Guests get the AuthGate and their
 * action is finished when they come back signed in.
 */
export function usePostActions({
  viewerId,
  source,
  isReady,
  overTabs = false,
  getPost,
  getCreator,
  onRetryMedia,
}: Options) {
  const router = useRouter();
  const isGuest = viewerId === null;
  const [failure, setFailure] = useActionFailure();
  const [isGateVisible, setIsGateVisible] = useState(false);
  // The post whose comments are open, if any.
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  // What a guest tapped before the AuthGate opened; kept only if they sign in.
  const guestIntent = useRef<PendingSocialAction | null>(null);
  // A guest wants to comment: the AuthGate opens once the comments are closed.
  const guestCommentsPostId = useRef<string | null>(null);

  const { toggle: toggleSocial, setActive: setSocialActive } = useSocialActions({
    viewerId,
    source,
    getPost,
    onFailure: setFailure,
  });
  const { setFollowing } = useFollowActions({
    viewerId,
    source,
    getCreator,
    onFailure: setFailure,
  });

  // Back from sign-in or sign-up: finish what the guest asked for. It only
  // ever adds; a post already WOAHed or saved stays as it is.
  useEffect(() => {
    if (!viewerId || !isReady) {
      return;
    }

    const pending = takePendingSocialAction();

    if (pending?.kind === "follow") {
      setFollowing(pending.creatorId, true);
    } else if (pending?.kind === "comments") {
      setCommentsPostId(pending.postId);
    } else if (pending?.kind === "safety") {
      setSafetyTarget(pending.target);
    } else if (pending?.kind === "recreate") {
      router.push({ pathname: "/recipe/[postId]", params: { postId: pending.postId } });
    } else if (pending) {
      setSocialActive(pending.kind, pending.postId, true);
    }
  }, [viewerId, isReady, setSocialActive, setFollowing, router]);

  const openGate = useCallback((intent: PendingSocialAction | null = null) => {
    guestIntent.current = intent;
    setIsGateVisible(true);
  }, []);

  const onSocialToggle = useCallback(
    (kind: SocialKind, postId: string) => {
      if (isGuest) {
        openGate({ kind, postId });
        return;
      }

      setFailure(null);
      toggleSocial(kind, postId);
    },
    [isGuest, openGate, toggleSocial, setFailure],
  );

  const onFollowPress = useCallback(
    (creatorId: string) => {
      if (isGuest) {
        openGate({ kind: "follow", creatorId });
        return;
      }

      setFailure(null);
      const creator = getCreator(creatorId);

      if (creator?.viewerFollow === "following") {
        confirmUnfollow(creator.username, () => setFollowing(creatorId, false));
      } else {
        // Cancelling a request is cheap to undo: no confirmation.
        setFollowing(creatorId, creator?.viewerFollow !== "requested");
      }
    },
    [isGuest, openGate, getCreator, setFollowing, setFailure],
  );

  const onOpenComments = useCallback(
    (postId: string) => {
      track("comments_opened", { post_id: postId, source });
      setCommentsPostId(postId);
    },
    [source],
  );

  const onOpenProfile = useCallback(
    (creatorId: string) => {
      setCommentsPostId(null);
      openProfile(router, creatorId, { overTabs });
    },
    [router, overTabs],
  );

  const onOpenRecipe = useCallback(
    (postId: string) => {
      track("recipe_opened", { post_id: postId, source });
      // Over the Recipe already: go back to it instead of stacking another.
      router[overTabs ? "dismissTo" : "push"]({
        pathname: "/recipe/[postId]",
        params: { postId },
      });
    },
    [router, source, overTabs],
  );

  const onRecreate = useCallback(
    (postId: string, state: RecreateState, resultPostId: string | null) => {
      if (state === "result_published" && resultPostId) {
        openPost(router, resultPostId, { overTabs });
        return;
      }

      const composer = resultHref(postId, state, null);

      if (composer) {
        router.push(composer);
        return;
      }

      track("recreate_click", { post_id: postId, source });
      // A new Recreate always starts in the Recipe. A started one also goes
      // through it, so Back from Recreate Mode lands there.
      router[overTabs ? "dismissTo" : "push"]({
        pathname: "/recipe/[postId]",
        params: state === "not_started" ? { postId } : { postId, resume: state },
      });
    },
    [router, source, overTabs],
  );

  const onShare = useCallback((post: FeedPost) => {
    const title = lookTitle(i18n.t, post.caption);
    const { username } = post.creator;
    const message = username
      ? i18n.t("feed.share.withHandle", { title, username })
      : i18n.t("feed.share.withoutHandle", { title });

    Share.share({ message }).catch(() => {
      // The share sheet reports its own errors; nothing to recover here.
    });
  }, []);

  const onMore = useCallback((post: FeedPost) => {
    const { id, username } = post.creator;

    setSafetyTarget({ type: "post", id: post.id, userId: id, username });
  }, []);

  const handleCommentCountChange = useCallback(
    (postId: string, delta: number) =>
      sendLoadedChange(viewerId, {
        type: "post",
        postId,
        update: (post) => ({ ...post, commentCount: Math.max(0, post.commentCount + delta) }),
      }),
    [viewerId],
  );

  const sheets = (
    <>
      <CommentsSheet
        postId={commentsPostId}
        viewerId={viewerId}
        source={source}
        onClose={() => setCommentsPostId(null)}
        onOpenProfile={onOpenProfile}
        onRequireAuth={() => {
          guestCommentsPostId.current = commentsPostId;
          setCommentsPostId(null);
        }}
        onClosed={() => {
          const postId = guestCommentsPostId.current;
          guestCommentsPostId.current = null;

          // Signing in brings the guest back to these comments.
          if (postId) {
            openGate({ kind: "comments", postId });
          }
        }}
        onCountChange={handleCommentCountChange}
      />

      <SafetySheet
        target={safetyTarget}
        viewerId={viewerId}
        source={source}
        onClose={() => setSafetyTarget(null)}
        onRequireAuth={(target) => openGate({ kind: "safety", target })}
      />

      <AuthGateSheet
        visible={isGateVisible}
        onClose={() => setIsGateVisible(false)}
        onBeforeSignIn={() => {
          if (guestIntent.current) {
            setPendingSocialAction(guestIntent.current);
            guestIntent.current = null;
          }
        }}
      />
    </>
  );

  return {
    failure,
    openGate,
    isGateVisible,
    sheets,
    /** Spread on each VideoPost. */
    videoPostHandlers: {
      onSocialToggle,
      onFollowPress,
      onOpenComments,
      onOpenProfile,
      onOpenRecipe,
      onRecreate,
      onShare,
      onMore,
      onRetryMedia,
    },
  };
}
