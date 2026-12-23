import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { subscribeToLoadedChanges } from "@/lib/loaded-posts";
import { classifyRequestFailure, type RequestFailure } from "@/lib/network";
import { fetchPublicProfile, type PublicProfile } from "@/lib/profile";

type ProfileState = {
  key: string;
  status: "loading" | "ready" | "error";
  /** Null when ready: the account does not exist. */
  profile: PublicProfile | null;
  failure: RequestFailure | null;
};

/**
 * A profile as the viewer sees it, reloaded whenever its screen is visible
 * again. What is loaded stays visible if a later reload fails.
 */
export function useProfile(profileId: string, viewerId: string | null) {
  const key = `${profileId}:${viewerId ?? "guest"}`;
  const [state, setState] = useState<ProfileState>({
    key: "",
    status: "loading",
    profile: null,
    failure: null,
  });
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      fetchPublicProfile(profileId, viewerId).then(
        (profile) => isActive && setState({ key, status: "ready", profile, failure: null }),
        (error: unknown) =>
          isActive &&
          setState((latest) => {
            const failure = classifyRequestFailure(error);

            return latest.key === key && latest.profile
              ? { ...latest, failure }
              : { key, status: "error", profile: null, failure };
          }),
      );

      return () => {
        isActive = false;
      };
      // attempt re-runs the load when the viewer retries.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, profileId, viewerId, attempt]),
  );

  // Followed or unfollowed here or on one of their videos.
  useEffect(
    () =>
      subscribeToLoadedChanges((changedBy, change) => {
        if (change.type !== "follow" || change.creatorId !== profileId || changedBy !== viewerId) {
          return;
        }

        setState((latest) => {
          const { profile } = latest;

          if (latest.key !== key || !profile || profile.viewerFollow === change.state) {
            return latest;
          }

          const delta =
            Number(change.state === "following") - Number(profile.viewerFollow === "following");

          return {
            ...latest,
            profile: {
              ...profile,
              viewerFollow: change.state,
              totals: profile.totals && {
                ...profile.totals,
                followers: Math.max(0, profile.totals.followers + delta),
              },
            },
          };
        });
      }),
    [key, profileId, viewerId],
  );

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  const retry = useCallback(() => {
    setState({ key, status: "loading", profile: null, failure: null });
    reload();
  }, [key, reload]);

  const current: ProfileState =
    state.key === key ? state : { key, status: "loading", profile: null, failure: null };

  return { ...current, reload, retry };
}
