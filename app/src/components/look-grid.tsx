import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import type { ComponentProps, ReactElement } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { BrandColors, Colors, FontFamily, Radius, Space } from "@/constants/theme";
import type { usePagedList } from "@/hooks/use-paged-list";
import { lookTitle } from "@/lib/format";
import type { LookTile } from "@/lib/looks";

const COLUMNS = 3;
const GAP = Space[2];
/** Enough to fill the first screen under a header. */
const SKELETON_TILES = 6;

/** Horizontal margin of screens with a grid. */
export const GRID_INSET = Space[4];

export function useTileWidth(): number {
  const { width } = useWindowDimensions();

  return Math.floor((width - GRID_INSET * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
}

/** One look: its poster and title. Opens the video. */
export function LookTileButton({
  look,
  width,
  onPress,
}: {
  look: LookTile;
  width: number;
  onPress: (postId: string) => void;
}) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;
  const title = lookTitle(t, look.caption, look.isResult ? t("common.look.result") : undefined);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={look.isResult ? t("common.look.resultOf", { title }) : title}
      accessibilityHint={t("common.hints.opensVideo")}
      onPress={() => onPress(look.postId)}
      style={({ pressed }) => [
        styles.tile,
        { width, backgroundColor: colors.backgroundElement },
        pressed && styles.pressed,
      ]}
    >
      {look.posterUrl ? (
        <Image
          source={{ uri: look.posterUrl }}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          accessible={false}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Ionicons name="videocam-outline" size={24} color={colors.textSecondary} />
        </View>
      )}
      <View style={styles.tileScrim}>
        <Text style={styles.tileTitle} numberOfLines={2}>
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

/** Placeholder with the shape of the grid. */
export function GridSkeleton() {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;
  const width = useTileWidth();

  return (
    <View
      style={styles.skeleton}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t("common.look.loading")}
    >
      {Array.from({ length: SKELETON_TILES }, (_, index) => (
        <View
          key={index}
          style={[styles.tile, { width, backgroundColor: colors.backgroundElement }]}
        />
      ))}
    </View>
  );
}

type ListMessageProps = {
  icon?: ComponentProps<typeof Ionicons>["name"];
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

/** Empty and error states inside a list. */
export function ListMessage({ icon, title, message, actionLabel, onAction }: ListMessageProps) {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <View style={styles.message}>
      {icon && <Ionicons name={icon} size={28} color={colors.textSecondary} />}
      <ThemedText type="h3" accessibilityRole="header" style={styles.centered}>
        {title}
      </ThemedText>
      {message && (
        <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.centered}>
          {message}
        </ThemedText>
      )}
      {actionLabel && onAction && (
        <View style={styles.messageAction}>
          <Button label={actionLabel} variant="outline" onPress={onAction} />
        </View>
      )}
    </View>
  );
}

/** A first load that failed, for any list. */
export function ListError({
  failure,
  onRetry,
}: {
  failure: "offline" | "server" | null;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ListMessage
      icon={failure === "offline" ? "cloud-offline-outline" : "alert-circle-outline"}
      title={
        failure === "offline" ? t("common.errors.offlineTitle") : t("common.errors.loadFailed")
      }
      message={
        failure === "offline" ? t("common.errors.connectAndRetry") : t("common.errors.server")
      }
      actionLabel={t("common.tryAgain")}
      onAction={onRetry}
    />
  );
}

/** Under a loaded list: the next page is coming, or it failed. */
export function ListFooter({
  isLoadingMore,
  failure,
  hasMore,
  onRetry,
}: {
  isLoadingMore: boolean;
  failure: "offline" | "server" | null;
  hasMore: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (isLoadingMore) {
    return (
      <ActivityIndicator
        style={styles.footer}
        color={BrandColors.accent.primary}
        accessibilityLabel={t("common.list.loadingMore")}
      />
    );
  }

  if (!failure) {
    return null;
  }

  return (
    <View style={styles.footer}>
      <ThemedText
        type="caption"
        themeColor="textSecondary"
        accessibilityRole="alert"
        style={styles.centered}
      >
        {t(
          hasMore
            ? failure === "offline"
              ? "common.list.loadMoreOffline"
              : "common.list.loadMoreFailed"
            : failure === "offline"
              ? "common.list.staleOffline"
              : "common.list.stale",
        )}
      </ThemedText>
      <Button label={t("common.tryAgain")} variant="ghost" onPress={onRetry} />
    </View>
  );
}

type LookGridProps = {
  list: Pick<
    ReturnType<typeof usePagedList<LookTile, unknown>>,
    | "status"
    | "items"
    | "failure"
    | "hasMore"
    | "isRefreshing"
    | "isLoadingMore"
    | "loadMore"
    | "refresh"
    | "retry"
  >;
  /** Above the looks; scrolls with them. */
  header?: ReactElement;
  empty: ReactElement;
  /** Also refreshes what the header shows. */
  onRefresh?: () => void;
  onOpenPost: (postId: string) => void;
};

/** Grid of looks with its loading, empty, error and next page states. */
export function LookGrid({ list, header, empty, onRefresh, onOpenPost }: LookGridProps) {
  const width = useTileWidth();

  const handleRefresh = () => {
    onRefresh?.();
    void list.refresh();
  };

  return (
    <FlatList
      data={list.items}
      numColumns={COLUMNS}
      keyExtractor={(look) => look.postId}
      renderItem={({ item }) => <LookTileButton look={item} width={width} onPress={onOpenPost} />}
      columnWrapperStyle={styles.row}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={header}
      ListEmptyComponent={
        list.status === "loading" ? (
          <GridSkeleton />
        ) : list.status === "error" ? (
          <ListError failure={list.failure} onRetry={list.retry} />
        ) : (
          empty
        )
      }
      ListFooterComponent={
        list.items.length > 0 ? (
          <ListFooter
            isLoadingMore={list.isLoadingMore}
            failure={list.failure}
            hasMore={list.hasMore}
            onRetry={list.hasMore ? list.loadMore : handleRefresh}
          />
        ) : null
      }
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.6}
      refreshControl={
        <RefreshControl
          refreshing={list.isRefreshing}
          onRefresh={handleRefresh}
          tintColor={BrandColors.accent.primary}
          colors={[BrandColors.accent.primary]}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingBottom: Space[8],
  },

  row: {
    gap: GAP,
    paddingHorizontal: GRID_INSET,
    marginBottom: GAP,
  },

  skeleton: {
    flexDirection: "row",
    flexWrap: "wrap",
    // Stretched, empty tiles lose the height their aspect ratio gives them.
    alignItems: "flex-start",
    gap: GAP,
    paddingHorizontal: GRID_INSET,
  },

  tile: {
    aspectRatio: 9 / 16,
    borderRadius: Radius.md,
    overflow: "hidden",
    justifyContent: "flex-end",
  },

  tileScrim: {
    padding: Space[2],
    paddingTop: Space[6],
    experimental_backgroundImage:
      "linear-gradient(to bottom, rgba(11, 11, 11, 0) 0%, rgba(11, 11, 11, 0.7) 100%)",
  },

  tileTitle: {
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.meta,
    fontSize: 12,
    lineHeight: 16,
  },

  center: {
    alignItems: "center",
    justifyContent: "center",
  },

  centered: {
    textAlign: "center",
  },

  message: {
    minHeight: 200,
    alignItems: "center",
    justifyContent: "center",
    gap: Space[2],
    paddingHorizontal: Space[8],
    paddingVertical: Space[8],
  },

  messageAction: {
    minWidth: 160,
    marginTop: Space[3],
  },

  footer: {
    alignItems: "center",
    paddingVertical: Space[4],
  },

  pressed: {
    opacity: 0.7,
  },
});
