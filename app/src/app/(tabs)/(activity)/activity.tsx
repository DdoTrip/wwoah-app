import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import type { TFunction } from "i18next";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthGate } from "@/components/auth-gate";
import { ListError, ListFooter, ListMessage } from "@/components/look-grid";
import { ThemedText } from "@/components/themed-text";
import { UserAvatar } from "@/components/user-avatar";
import { BrandColors, Colors, FontFamily, Radius, Space, Typography } from "@/constants/theme";
import { usePagedList } from "@/hooks/use-paged-list";
import {
  type ActivityCursor,
  type ActivityItem,
  fetchActivity,
  fetchActivitySeenAt,
  markActivitySeen,
} from "@/lib/activity";
import { track } from "@/lib/analytics";
import { formatAge, lookTitle } from "@/lib/format";
import { openPost, openProfile } from "@/lib/open-content";
import { useIsBlocked } from "@/lib/removed-content";
import { useAuth } from "@/providers/auth-context";

export default function ActivityScreen() {
  const { user } = useAuth();

  return <AuthGate returnTo="activity">{user && <Activity viewerId={user.id} />}</AuthGate>;
}

/** What the sentence says after the person's name. */
function describe(t: TFunction, { kind, post, comment }: ActivityItem): string {
  switch (kind) {
    case "woah":
      return t(post?.isResult ? "activity.woahResult" : "activity.woahLook");
    case "comment":
      return t(post?.isResult ? "activity.commentResult" : "activity.commentLook", {
        comment: comment ?? "",
      });
    case "follow":
      return t("activity.follow");
    case "result":
      return t("activity.result");
  }
}

function Activity({ viewerId }: { viewerId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const list = usePagedList<ActivityItem, ActivityCursor>({
    key: viewerId,
    getId: (item) => item.id,
    load: fetchActivity,
  });
  const { refreshOnFocus, status } = list;
  const newest = list.items[0]?.createdAt ?? null;
  const isBlocked = useIsBlocked(viewerId);

  // What was new when this visit started stays marked during it.
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      track("activity_opened");
      refreshOnFocus();
      fetchActivitySeenAt(viewerId).then((value) => {
        if (isActive) {
          setSeenAt(value);
          setIsFocused(true);
        }
      });

      return () => {
        isActive = false;
        setIsFocused(false);
      };
    }, [viewerId, refreshOnFocus]),
  );

  useEffect(() => {
    if (isFocused && status === "ready" && newest) {
      void markActivitySeen(viewerId, newest);
    }
  }, [isFocused, status, newest, viewerId]);

  const openItem = ({ kind, post, actor }: ActivityItem) => {
    if (post) {
      openPost(router, post.id, { comments: kind === "comment" });
    } else {
      openProfile(router, actor.id);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ThemedText type="h1" accessibilityRole="header" style={styles.title}>
        {t("activity.title")}
      </ThemedText>

      <FlatList
        data={list.items.filter(({ actor }) => !isBlocked(actor.id))}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ActivityRow
            item={item}
            isNew={seenAt !== null && new Date(item.createdAt) > new Date(seenAt)}
            onPress={() => openItem(item)}
            onOpenActor={() => openProfile(router, item.actor.id)}
          />
        )}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          status === "loading" ? (
            <ActivitySkeleton />
          ) : status === "error" ? (
            <ListError failure={list.failure} onRetry={list.retry} />
          ) : (
            <ListMessage
              icon="notifications-outline"
              title={t("activity.emptyTitle")}
              message={t("activity.emptyMessage")}
              actionLabel={t("common.look.create")}
              onAction={() => router.navigate("/create")}
            />
          )
        }
        ListFooterComponent={
          list.items.length > 0 ? (
            <ListFooter
              isLoadingMore={list.isLoadingMore}
              failure={list.failure}
              hasMore={list.hasMore}
              onRetry={list.hasMore ? list.loadMore : list.refresh}
            />
          ) : null
        }
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.6}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefreshing}
            onRefresh={list.refresh}
            tintColor={BrandColors.accent.primary}
            colors={[BrandColors.accent.primary]}
          />
        }
      />
    </SafeAreaView>
  );
}

function ActivityRow({
  item,
  isNew,
  onPress,
  onOpenActor,
}: {
  item: ActivityItem;
  isNew: boolean;
  onPress: () => void;
  onOpenActor: () => void;
}) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;
  const handle = item.actor.username ? `@${item.actor.username}` : t("activity.someone");
  const text = describe(t, item);
  const age = formatAge(t, item.createdAt);
  const label = `${handle} ${text}. ${age}`;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.openProfileOf", { handle })}
        onPress={onOpenActor}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <UserAvatar
          uri={item.actor.avatarUrl}
          size={44}
          accessibilityLabel={t("common.photoOf", { handle })}
        />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isNew ? t("activity.newLabel", { text: label }) : label}
        accessibilityHint={
          item.post ? t("common.hints.opensVideo") : t("common.hints.opensProfile")
        }
        onPress={onPress}
        style={({ pressed }) => [styles.content, pressed && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={[styles.sentence, { color: colors.text }]} numberOfLines={3}>
            <Text style={styles.handle}>{handle}</Text>
            {` ${text}`}
          </Text>
          <Text style={[styles.age, { color: colors.textSecondary }]} numberOfLines={1}>
            {item.post && item.kind !== "result"
              ? `${lookTitle(t, item.post.caption)} · ${age}`
              : age}
          </Text>
        </View>

        {isNew && <View style={styles.newDot} />}

        {item.post && (
          <View style={[styles.poster, { backgroundColor: colors.backgroundElement }]}>
            {item.post.posterUrl && (
              <Image
                source={{ uri: item.post.posterUrl }}
                contentFit="cover"
                style={StyleSheet.absoluteFill}
                accessible={false}
              />
            )}
          </View>
        )}
      </Pressable>
    </View>
  );
}

function ActivitySkeleton() {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;
  const fill = { backgroundColor: colors.backgroundElement };

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t("activity.loading")}>
      {[0, 1, 2, 3, 4].map((index) => (
        <View key={index} style={styles.row}>
          <View style={[styles.skeletonAvatar, fill]} />
          <View style={[styles.skeletonLine, fill]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  title: {
    marginTop: 0,
    paddingHorizontal: Space[4],
    paddingTop: Space[3],
    paddingBottom: Space[3],
  },

  list: {
    flexGrow: 1,
    paddingBottom: Space[6],
  },

  row: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
    paddingHorizontal: Space[4],
    paddingVertical: Space[2],
  },

  content: {
    flex: 1,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
  },

  text: {
    flex: 1,
    gap: 2,
  },

  sentence: {
    ...Typography.bodySmall,
  },

  handle: {
    fontFamily: FontFamily.meta,
  },

  age: {
    ...Typography.caption,
  },

  newDot: {
    width: Space[2],
    height: Space[2],
    borderRadius: Radius.full,
    backgroundColor: BrandColors.accent.primary,
  },

  poster: {
    width: 40,
    height: 56,
    overflow: "hidden",
    borderRadius: Radius.sm,
  },

  skeletonAvatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
  },

  skeletonLine: {
    flex: 1,
    height: 14,
    borderRadius: Radius.sm,
  },

  pressed: {
    opacity: 0.7,
  },
});
