import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef } from "react";

import { track } from "@/lib/analytics";
import type { FeedPost } from "@/lib/feed";
import { sendLoadedChange } from "@/lib/loaded-posts";
import { classifyRequestFailure, type RequestFailure } from "@/lib/network";
import type { SocialKind } from "@/lib/pending-social-action";
import { setSaved, setWoah } from "@/lib/social";

export type SocialActionFailure = {
  kind: SocialKind | "follow";
  /** What the viewer was trying to do: add (true) or remove (false). */
  active: boolean;
  failure: RequestFailure;
};

type Entry = {
  /** Last state the server confirmed (or the state before the first tap). */
  confirmed: boolean;
  /** What the viewer wants now; may change while a request is in flight. */
  desired: boolean;
  inFlight: boolean;
};

type Options = {
  viewerId: string | null;
  /** Where the viewer acted, for analytics. */
  source: string;
  getPost: (postId: string) => FeedPost | undefined;
  onFailure: (failure: SocialActionFailure) => void;
};

function readFlag(post: FeedPost, kind: SocialKind): boolean {
  return kind === "woah" ? post.viewerHasWoah : post.viewerHasSaved;
}

/** Returns the post with the flag set, keeping the WOAH count in step. */
function withFlag(post: FeedPost, kind: SocialKind, active: boolean): FeedPost {
  if (readFlag(post, kind) === active) {
    return post;
  }

  if (kind === "save") {
    return { ...post, viewerHasSaved: active };
  }

  return {
    ...post,
    viewerHasWoah: active,
    woahCount: Math.max(0, post.woahCount + (active ? 1 : -1)),
  };
}

const EVENTS = {
  woah: { on: "woah_added", off: "woah_removed" },
  save: { on: "post_saved", off: "post_unsaved" },
} as const;

/**
 * WOAH and Save for the signed-in viewer, applied optimistically.
 *
 * The UI changes on tap. Requests for one post and action are serialized:
 * rapid taps only send what is still needed once the previous request
 * settles, so the server ends on the viewer's last choice. A failure rolls
 * the post back to the last confirmed state and is reported, never hidden.
 */
export function useSocialActions({ viewerId, source, getPost, onFailure }: Options) {
  const entries = useRef(new Map<string, Entry>());
  const onFailureRef = useRef(onFailure);

  useEffect(() => {
    onFailureRef.current = onFailure;
  });

  // Another account must never inherit the previous one's pending writes.
  useEffect(() => {
    entries.current = new Map();
  }, [viewerId]);

  const updatePost = useCallback(
    (postId: string, update: (post: FeedPost) => FeedPost) =>
      sendLoadedChange(viewerId, { type: "post", postId, update }),
    [viewerId],
  );

  const flush = useCallback(
    async (kind: SocialKind, postId: string) => {
      if (!viewerId) {
        return;
      }

      const map = entries.current;
      const key = `${kind}:${postId}`;
      const entry = map.get(key);

      if (!entry || entry.inFlight) {
        return;
      }

      entry.inFlight = true;

      try {
        while (entry.desired !== entry.confirmed) {
          const target = entry.desired;

          try {
            await (kind === "woah" ? setWoah : setSaved)(viewerId, postId, target);
            entry.confirmed = target;
            track(target ? EVENTS[kind].on : EVENTS[kind].off, { post_id: postId, source });
          } catch (error) {
            // Roll back to what the server has and stop: retrying on our own
            // could fight a later tap. The viewer can simply tap again.
            entry.desired = entry.confirmed;
            updatePost(postId, (post) => withFlag(post, kind, entry.confirmed));
            onFailureRef.current({
              kind,
              active: target,
              failure: classifyRequestFailure(error),
            });
          }
        }
      } finally {
        entry.inFlight = false;

        if (map.get(key) === entry) {
          map.delete(key);
        }
      }
    },
    [viewerId, source, updatePost],
  );

  /** Moves a post's WOAH or Save to `active` (no-op if already there). */
  const setActive = useCallback(
    (kind: SocialKind, postId: string, active: boolean) => {
      if (!viewerId) {
        return;
      }

      const key = `${kind}:${postId}`;
      const post = getPost(postId);
      let entry = entries.current.get(key);

      if (!entry) {
        // Not loaded in the feed (e.g. a pending action after sign-in):
        // assume it is not set yet; the write is idempotent either way.
        const current = post ? readFlag(post, kind) : !active;

        if (current === active) {
          return;
        }

        entry = { confirmed: current, desired: active, inFlight: false };
        entries.current.set(key, entry);
      } else if (entry.desired === active) {
        return;
      } else {
        entry.desired = active;
      }

      updatePost(postId, (latest) => withFlag(latest, kind, active));
      void flush(kind, postId);
    },
    [viewerId, getPost, updatePost, flush],
  );

  /** Tap on WOAH or Save: flips the viewer's current choice. */
  const toggle = useCallback(
    (kind: SocialKind, postId: string) => {
      const entry = entries.current.get(`${kind}:${postId}`);
      const post = getPost(postId);
      const current = entry ? entry.desired : post ? readFlag(post, kind) : false;
      const next = !current;

      if (kind === "woah" && next) {
        // Tactile confirmation of the WOAH; silently skipped where unsupported.
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      }

      setActive(kind, postId, next);
    },
    [getPost, setActive],
  );

  return { toggle, setActive };
}
