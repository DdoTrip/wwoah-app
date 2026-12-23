import { useCallback, useEffect, useRef } from "react";

import type { SocialActionFailure } from "@/hooks/use-social-actions";
import { track } from "@/lib/analytics";
import type { FeedCreator } from "@/lib/feed";
import { followCreator, type FollowState, unfollowCreator } from "@/lib/follow";
import { sendLoadedChange } from "@/lib/loaded-posts";
import { classifyRequestFailure } from "@/lib/network";

export type FollowedCreator = Pick<FeedCreator, "isPrivate" | "viewerFollow">;

type Entry = {
  /** Last state the server confirmed (or the state before the first tap). */
  confirmed: FollowState;
  /** Whether the viewer wants to follow (or have a pending request). */
  desired: boolean;
  inFlight: boolean;
};

type Options = {
  viewerId: string | null;
  /** Where the viewer acted, for analytics. */
  source: string;
  getCreator: (creatorId: string) => FollowedCreator | undefined;
  onFailure: (failure: SocialActionFailure) => void;
};

function isActive(state: FollowState): boolean {
  return state !== "none";
}

/**
 * Follow / unfollow for the signed-in viewer, applied optimistically to every
 * loaded copy of the creator. Same contract as WOAH and Save: requests are
 * serialized per creator, the server ends on the last choice, and a failure
 * rolls back to the last confirmed state and is reported.
 */
export function useFollowActions({ viewerId, source, getCreator, onFailure }: Options) {
  const entries = useRef(new Map<string, Entry>());
  const onFailureRef = useRef(onFailure);

  useEffect(() => {
    onFailureRef.current = onFailure;
  });

  useEffect(() => {
    entries.current = new Map();
  }, [viewerId]);

  const apply = useCallback(
    (creatorId: string, state: FollowState) =>
      sendLoadedChange(viewerId, { type: "follow", creatorId, state }),
    [viewerId],
  );

  const flush = useCallback(
    async (creatorId: string) => {
      const map = entries.current;
      const entry = map.get(creatorId);

      if (!viewerId || !entry || entry.inFlight) {
        return;
      }

      entry.inFlight = true;

      try {
        while (entry.desired !== isActive(entry.confirmed)) {
          const target = entry.desired;

          try {
            if (target) {
              const isPrivate = getCreator(creatorId)?.isPrivate;
              entry.confirmed = await followCreator(viewerId, { id: creatorId, isPrivate });
              track("follow_created", {
                creator_id: creatorId,
                is_request: entry.confirmed === "requested",
                source,
              });
            } else {
              await unfollowCreator(viewerId, creatorId);
              entry.confirmed = "none";
              track("follow_removed", { creator_id: creatorId, source });
            }

            // The server decides between following and requested.
            if (entry.desired === target) {
              apply(creatorId, entry.confirmed);
            }
          } catch (error) {
            entry.desired = isActive(entry.confirmed);
            apply(creatorId, entry.confirmed);
            onFailureRef.current({
              kind: "follow",
              active: target,
              failure: classifyRequestFailure(error),
            });
          }
        }
      } finally {
        entry.inFlight = false;

        if (map.get(creatorId) === entry) {
          map.delete(creatorId);
        }
      }
    },
    [viewerId, source, getCreator, apply],
  );

  /** Follows (or requests) when `follow` is true, unfollows or cancels otherwise. */
  const setFollowing = useCallback(
    (creatorId: string, follow: boolean) => {
      if (!viewerId || creatorId === viewerId) {
        return;
      }

      const creator = getCreator(creatorId);
      let entry = entries.current.get(creatorId);

      if (!entry) {
        // Not loaded (e.g. a pending action after sign-in): assume the
        // opposite; both writes are idempotent.
        const current: FollowState = creator ? creator.viewerFollow : follow ? "none" : "following";

        if (isActive(current) === follow) {
          return;
        }

        entry = { confirmed: current, desired: follow, inFlight: false };
        entries.current.set(creatorId, entry);
      } else if (entry.desired === follow) {
        return;
      } else {
        entry.desired = follow;
      }

      // Optimistic: a private account shows "Requested" right away.
      apply(creatorId, follow ? (creator?.isPrivate ? "requested" : "following") : "none");
      void flush(creatorId);
    },
    [viewerId, getCreator, apply, flush],
  );

  return { setFollowing };
}
