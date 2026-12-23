import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AuthGateSheet } from "@/components/auth-gate-sheet";
import { GRID_INSET, GridSkeleton, ListError, ListMessage, LookGrid } from "@/components/look-grid";
import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { type SegmentedTab, SegmentedTabs } from "@/components/ui/segmented-tabs";
import { UserAvatar } from "@/components/user-avatar";
import { Radius, Space } from "@/constants/theme";
import { useFollowActions } from "@/hooks/use-follow-actions";
import { useGoHome } from "@/hooks/use-go-home";
import { usePagedList } from "@/hooks/use-paged-list";
import { confirmUnfollow, socialFailureMessage, useActionFailure } from "@/hooks/use-post-actions";
import type { useProfile } from "@/hooks/use-profile";
import { useColors } from "@/hooks/use-themed-styles";
import { getAvatarUrl } from "@/lib/avatar";
import type { FeedCursor } from "@/lib/feed";
import { formatCount } from "@/lib/format";
import {
  fetchProfileLooks,
  fetchSavedLooks,
  type LooksPage,
  type LookTile,
  type SavedCursor,
} from "@/lib/looks";
import { openPost } from "@/lib/open-content";
import { setPendingSocialAction, takePendingSocialAction } from "@/lib/pending-social-action";
import type { ProfileTotals, PublicProfile } from "@/lib/profile";
import { useIsBlocked, useRemovedPosts } from "@/lib/removed-content";

const AVATAR_SIZE = 96;

type ProfileTab = "posts" | "recreations" | "saved";

type ProfileViewProps = {
  profileId: string;
  viewerId: string | null;
  /** From useProfile: the screen needs it too, for its header. */
  state: ReturnType<typeof useProfile>;
};

/** A profile: who they are, their tutorials and their Results. */
export function ProfileView({ profileId, viewerId, state }: ProfileViewProps) {
  const { t } = useTranslation();
  const { status, profile, failure, retry } = state;
  const colors = useColors();
  const isBlocked = useIsBlocked(viewerId)(profileId);

  if (isBlocked) {
    return (
      <ListMessage
        icon="ban-outline"
        title={t("profile.blocked.title")}
        message={t("profile.blocked.message")}
      />
    );
  }

  if (status === "loading") {
    return (
      <View style={styles.loading}>
        <View style={[styles.avatarPlaceholder, { backgroundColor: colors.backgroundElement }]} />
        <GridSkeleton />
      </View>
    );
  }

  if (status === "error") {
    return <ListError failure={failure} onRetry={retry} />;
  }

  if (!profile) {
    return (
      <ListMessage
        icon="person-outline"
        title={t("profile.unavailable.title")}
        message={t("profile.unavailable.message")}
      />
    );
  }

  return (
    <LoadedProfile
      key={`${profileId}:${viewerId ?? "guest"}`}
      profile={profile}
      viewerId={viewerId}
      hasStaleData={failure !== null}
      onReload={state.reload}
    />
  );
}

function LoadedProfile({
  profile,
  viewerId,
  hasStaleData,
  onReload,
}: {
  profile: PublicProfile;
  viewerId: string | null;
  hasStaleData: boolean;
  onReload: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const isOwn = profile.id === viewerId;
  const isLocked = !isOwn && profile.isPrivate && profile.viewerFollow !== "following";
  const [tab, setTab] = useState<ProfileTab>("posts");
  const removed = useRemovedPosts();
  const tabs: SegmentedTab<ProfileTab>[] = [
    { key: "posts", label: t("profile.tabs.posts") },
    { key: "recreations", label: t("profile.tabs.recreations") },
  ];

  if (isOwn) {
    tabs.push({ key: "saved", label: t("profile.tabs.saved"), icon: "lock-closed-outline" });
  }

  const list = usePagedList<LookTile, FeedCursor | SavedCursor>({
    // Following a private account changes what it shows.
    key: `${profile.id}:${viewerId ?? "guest"}:${tab}:${isLocked}`,
    getId: (look) => look.postId,
    load: (cursor): Promise<LooksPage<FeedCursor | SavedCursor>> => {
      if (isLocked) {
        return Promise.resolve({ items: [], nextCursor: null });
      }

      return tab === "saved" && viewerId
        ? fetchSavedLooks(viewerId, cursor as SavedCursor | null)
        : fetchProfileLooks(
            profile.id,
            tab === "recreations" ? "recreations" : "posts",
            cursor as FeedCursor | null,
          );
    },
  });
  const { refreshOnFocus } = list;

  useFocusEffect(useCallback(() => refreshOnFocus(), [refreshOnFocus]));

  const items = useMemo(
    () => list.items.filter((look) => !removed.has(look.postId)),
    [list.items, removed],
  );

  return (
    <LookGrid
      list={{ ...list, items }}
      onRefresh={onReload}
      onOpenPost={(postId) => openPost(router, postId)}
      header={
        <View style={styles.header}>
          <Identity profile={profile} />
          {profile.totals && <Totals totals={profile.totals} />}

          {isOwn ? (
            <View style={styles.action}>
              <Button
                label={profile.username ? t("profile.edit.title") : t("profile.complete")}
                variant={profile.username ? "outline" : "primary"}
                onPress={() => router.push("/profile/edit")}
              />
            </View>
          ) : (
            <FollowButton profile={profile} viewerId={viewerId} />
          )}

          {hasStaleData && (
            <ThemedText
              type="caption"
              themeColor="textSecondary"
              accessibilityRole="alert"
              style={styles.centered}
            >
              {t("profile.stale")}
            </ThemedText>
          )}

          <SegmentedTabs tabs={tabs} selected={tab} onSelect={setTab} />
        </View>
      }
      empty={<EmptyTab tab={tab} profile={profile} isOwn={isOwn} isLocked={isLocked} />}
    />
  );
}

function Identity({ profile }: { profile: PublicProfile }) {
  const { t } = useTranslation();
  const handle = profile.username ? `@${profile.username}` : null;

  return (
    <View style={styles.identity}>
      <UserAvatar
        uri={getAvatarUrl(profile.avatarPath)}
        size={AVATAR_SIZE}
        accessibilityLabel={handle ? t("common.profilePhotoOf", { handle }) : t("profile.photo")}
      />
      <View style={styles.names}>
        <ThemedText type="h2" accessibilityRole="header" style={styles.centered}>
          {profile.displayName ?? handle ?? t("common.member")}
        </ThemedText>
        {profile.displayName && handle && (
          <ThemedText type="bodySmall" themeColor="textSecondary">
            {handle}
          </ThemedText>
        )}
      </View>
      {profile.bio && (
        <ThemedText type="body" style={styles.centered}>
          {profile.bio}
        </ThemedText>
      )}
    </View>
  );
}

function Totals({ totals }: { totals: ProfileTotals }) {
  const { t } = useTranslation();
  const items = [
    { label: t("profile.totals.followers", { count: totals.followers }), value: totals.followers },
    { label: t("profile.totals.following"), value: totals.following },
    { label: t("profile.totals.woahs", { count: totals.woahs }), value: totals.woahs },
  ];

  return (
    <View style={styles.totals}>
      {items.map(({ label, value }) => (
        <View
          key={label}
          style={styles.total}
          accessible
          accessibilityLabel={t("profile.totals.label", { value, label })}
        >
          <ThemedText type="h3">{formatCount(t, value)}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {label}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

/** Same rules as the Follow button of a video. Guests come back to it. */
function FollowButton({ profile, viewerId }: { profile: PublicProfile; viewerId: string | null }) {
  const { t } = useTranslation();
  const [isGateVisible, setIsGateVisible] = useState(false);
  const [failure, setFailure] = useActionFailure();
  const profileRef = useRef(profile);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const getCreator = useCallback(
    (creatorId: string) => (profileRef.current.id === creatorId ? profileRef.current : undefined),
    [],
  );
  const { setFollowing } = useFollowActions({
    viewerId,
    source: "profile",
    getCreator,
    onFailure: setFailure,
  });

  // Back from sign-in: finish the follow the guest asked for.
  useFocusEffect(
    useCallback(() => {
      if (!viewerId) {
        return;
      }

      const pending = takePendingSocialAction(["follow"]);

      if (pending?.kind === "follow") {
        setFollowing(pending.creatorId, true);
      }
    }, [viewerId, setFollowing]),
  );

  const state = profile.viewerFollow;

  const handlePress = () => {
    if (!viewerId) {
      setIsGateVisible(true);
      return;
    }

    setFailure(null);

    if (state === "following") {
      confirmUnfollow(profile.username, () => setFollowing(profile.id, false));
    } else {
      setFollowing(profile.id, state === "none");
    }
  };

  return (
    <View style={[styles.action, styles.follow]}>
      <Button
        label={t(`common.follow.${state}`)}
        variant={state === "none" ? "primary" : "outline"}
        accessibilityHint={viewerId ? undefined : t("common.hints.opensSignIn")}
        onPress={handlePress}
      />
      {failure && (
        <ThemedText type="caption" accessibilityRole="alert" style={styles.centered}>
          {socialFailureMessage(t, failure)}
        </ThemedText>
      )}
      <AuthGateSheet
        visible={isGateVisible}
        onClose={() => setIsGateVisible(false)}
        onBeforeSignIn={() => setPendingSocialAction({ kind: "follow", creatorId: profile.id })}
      />
    </View>
  );
}

function EmptyTab({
  tab,
  profile,
  isOwn,
  isLocked,
}: {
  tab: ProfileTab;
  profile: PublicProfile;
  isOwn: boolean;
  isLocked: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const goHome = useGoHome();

  if (isLocked) {
    return (
      <ListMessage
        icon="lock-closed-outline"
        title={t("profile.private.title")}
        message={
          profile.viewerFollow === "requested"
            ? t("profile.private.requested")
            : t("profile.private.follow")
        }
      />
    );
  }

  if (!isOwn) {
    return tab === "posts" ? (
      <ListMessage icon="videocam-outline" title={t("profile.empty.posts")} />
    ) : (
      <ListMessage icon="sparkles-outline" title={t("profile.empty.recreations")} />
    );
  }

  if (tab === "posts") {
    return (
      <ListMessage
        icon="videocam-outline"
        title={t("profile.empty.ownPostsTitle")}
        message={t("profile.empty.ownPostsMessage")}
        actionLabel={t("common.look.create")}
        onAction={() => router.navigate("/create")}
      />
    );
  }

  if (tab === "recreations") {
    return (
      <ListMessage
        icon="sparkles-outline"
        title={t("profile.empty.recreations")}
        message={t("profile.empty.ownRecreationsMessage")}
        actionLabel={t("profile.empty.findLook")}
        onAction={() => goHome()}
      />
    );
  }

  return (
    <ListMessage
      icon="bookmark-outline"
      title={t("profile.empty.savedTitle")}
      message={t("profile.empty.savedMessage")}
      actionLabel={t("profile.empty.findLook")}
      onAction={() => goHome()}
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    gap: Space[6],
    paddingTop: Space[2],
  },

  avatarPlaceholder: {
    alignSelf: "center",
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: Radius.full,
  },

  header: {
    gap: Space[4],
    paddingTop: Space[2],
    marginBottom: Space[3],
  },

  identity: {
    alignItems: "center",
    gap: Space[3],
    paddingHorizontal: Space[6],
  },

  names: {
    alignItems: "center",
  },

  centered: {
    textAlign: "center",
  },

  totals: {
    flexDirection: "row",
    paddingHorizontal: GRID_INSET,
  },

  total: {
    flex: 1,
    alignItems: "center",
  },

  /** The filled button is taller: nothing below moves when it changes. */
  follow: {
    minHeight: 52,
    justifyContent: "center",
  },

  action: {
    gap: Space[2],
    paddingHorizontal: GRID_INSET,
  },
});
