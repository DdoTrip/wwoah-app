import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CreatorBubble, CreatorRow } from "@/components/discover/creator-row";
import { SearchField } from "@/components/discover/search-field";
import { GRID_INSET, ListError, ListMessage, LookGrid } from "@/components/look-grid";
import { ThemedText } from "@/components/themed-text";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { BrandColors, Colors, ControlSize, FontFamily, Radius, Space } from "@/constants/theme";
import { usePagedList } from "@/hooks/use-paged-list";
import { track } from "@/lib/analytics";
import { POST_CATEGORIES, type PostCategory } from "@/lib/create-post";
import type { FeedCursor } from "@/lib/feed";
import {
  type CreatorSummary,
  fetchTrendingLooks,
  type LookTile,
  searchCreators,
  searchLooks,
} from "@/lib/looks";
import { openPost, openProfile } from "@/lib/open-content";
import { useIsBlocked } from "@/lib/removed-content";
import { useAuth } from "@/providers/auth-context";

/** Wait for a pause in typing before searching. */
const SEARCH_DELAY_MS = 300;

type SearchTab = "looks" | "creators";

/** The value after it stops changing; an emptied field applies at once. */
function useSettledQuery(value: string): string {
  const text = value.trim();
  const [settled, setSettled] = useState(text);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), text ? SEARCH_DELAY_MS : 0);

    return () => clearTimeout(timer);
  }, [text]);

  return text ? settled : "";
}

/** Intentional exploration: search, categories, trending looks and creators. */
export default function DiscoverScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [input, setInput] = useState("");
  const [category, setCategory] = useState<PostCategory | null>(null);
  const [searchTab, setSearchTab] = useState<SearchTab>("looks");
  const query = useSettledQuery(input);

  useFocusEffect(
    useCallback(() => {
      track("discover_opened");
    }, []),
  );

  const handleOpenPost = (postId: string) => {
    Keyboard.dismiss();
    openPost(router, postId);
  };
  const handleOpenProfile = (creatorId: string) => {
    Keyboard.dismiss();
    openProfile(router, creatorId);
  };
  const clearSearch = () => {
    setInput("");
    setCategory(null);
  };

  const showsCreators = query !== "" && searchTab === "creators";

  const renderBody = () => {
    if (showsCreators) {
      return <CreatorResults query={query} onOpen={handleOpenProfile} />;
    }

    if (query !== "" || category !== null) {
      return (
        <LookResults
          query={query}
          category={category}
          onOpenPost={handleOpenPost}
          onClear={clearSearch}
        />
      );
    }

    return <Explore onOpenPost={handleOpenPost} onOpenProfile={handleOpenProfile} />;
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.search}>
        <SearchField value={input} onChange={setInput} />
      </View>

      {query !== "" && (
        <SegmentedTabs<SearchTab>
          tabs={[
            { key: "looks", label: t("discover.looks") },
            { key: "creators", label: t("discover.creators") },
          ]}
          selected={searchTab}
          onSelect={setSearchTab}
        />
      )}
      {!showsCreators && <Categories selected={category} onSelect={setCategory} />}

      <View style={styles.container}>{renderBody()}</View>
    </SafeAreaView>
  );
}

function Categories({
  selected,
  onSelect,
}: {
  selected: PostCategory | null;
  onSelect: (category: PostCategory | null) => void;
}) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chips}
      >
        {POST_CATEGORIES.map((category) => {
          const isSelected = category === selected;

          return (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={t(`common.categories.${category}`)}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelect(isSelected ? null : category)}
              style={({ pressed }) => [
                styles.chip,
                { borderColor: colors.border },
                isSelected && styles.chipSelected,
                pressed && styles.pressed,
              ]}
            >
              <ThemedText
                type="bodySmall"
                style={[styles.chipLabel, isSelected && styles.chipLabelSelected]}
              >
                {t(`common.categories.${category}`)}
              </ThemedText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** What Discover shows before searching. */
function Explore({
  onOpenPost,
  onOpenProfile,
}: {
  onOpenPost: (postId: string) => void;
  onOpenProfile: (creatorId: string) => void;
}) {
  const { t } = useTranslation();
  const list = usePagedList<LookTile, never>({
    key: "trending",
    getId: (look) => look.postId,
    load: async () => ({ items: await fetchTrendingLooks(), nextCursor: null }),
  });
  const { user } = useAuth();
  const [creators, setCreators] = useState<CreatorSummary[]>([]);
  const [creatorsVersion, setCreatorsVersion] = useState(0);
  const { refreshOnFocus } = list;
  const isBlocked = useIsBlocked(user?.id ?? null);
  // Suggestions: never the viewer themselves.
  const suggested = creators.filter(({ id }) => id !== user?.id && !isBlocked(id));

  useFocusEffect(useCallback(() => refreshOnFocus(), [refreshOnFocus]));

  // An extra: without it the looks are still there.
  useEffect(() => {
    let isActive = true;

    searchCreators("").then(
      (loaded) => isActive && setCreators(loaded),
      () => undefined,
    );

    return () => {
      isActive = false;
    };
  }, [creatorsVersion, list.status]);

  return (
    <LookGrid
      list={list}
      onRefresh={() => setCreatorsVersion((value) => value + 1)}
      onOpenPost={onOpenPost}
      header={
        <View style={styles.sections}>
          {suggested.length > 0 && (
            <View style={styles.section}>
              <ThemedText type="h3" accessibilityRole="header" style={styles.sectionTitle}>
                {t("discover.creators")}
              </ThemedText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.creators}
              >
                {suggested.map((creator) => (
                  <CreatorBubble key={creator.id} creator={creator} onPress={onOpenProfile} />
                ))}
              </ScrollView>
            </View>
          )}

          <ThemedText type="h3" accessibilityRole="header" style={styles.sectionTitle}>
            {t("discover.trending")}
          </ThemedText>
        </View>
      }
      empty={
        <ListMessage
          icon="sparkles-outline"
          title={t("discover.emptyTitle")}
          message={t("discover.emptyMessage")}
        />
      }
    />
  );
}

function LookResults({
  query,
  category,
  onOpenPost,
  onClear,
}: {
  query: string;
  category: PostCategory | null;
  onOpenPost: (postId: string) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const list = usePagedList<LookTile, FeedCursor>({
    key: `${category ?? "all"}:${query}`,
    getId: (look) => look.postId,
    load: (cursor) => searchLooks({ query, category }, cursor),
  });
  const { status } = list;
  const resultCount = list.items.length;

  // Once per search; the text itself is private and never sent.
  useEffect(() => {
    if (status === "ready") {
      track("search_performed", { kind: "looks", category, has_text: query !== "", resultCount });
    }
    // Later pages are the same search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, query, category]);

  const place = category && t(`common.categories.${category}`);
  const emptyTitle = query
    ? place
      ? t("discover.noLooksForIn", { query, category: place })
      : t("discover.noLooksFor", { query })
    : place
      ? t("discover.noLooksIn", { category: place })
      : t("discover.noLooks");

  return (
    <LookGrid
      list={list}
      onOpenPost={onOpenPost}
      header={<View style={styles.resultsTop} />}
      empty={
        <ListMessage
          icon="search-outline"
          title={emptyTitle}
          message={query ? t("discover.tryAnother") : t("discover.exploreMeanwhile")}
          actionLabel={query ? t("discover.clear") : t("discover.showAll")}
          onAction={onClear}
        />
      }
    />
  );
}

function CreatorResults({ query, onOpen }: { query: string; onOpen: (creatorId: string) => void }) {
  const { t } = useTranslation();
  const list = usePagedList<CreatorSummary, never>({
    key: query,
    getId: (creator) => creator.id,
    load: async () => ({ items: await searchCreators(query), nextCursor: null }),
  });
  const { status } = list;
  const resultCount = list.items.length;
  const { user } = useAuth();
  const isBlocked = useIsBlocked(user?.id ?? null);

  useEffect(() => {
    if (status === "ready") {
      track("search_performed", {
        kind: "creators",
        category: null,
        has_text: true,
        resultCount,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, query]);

  return (
    <FlatList
      data={list.items.filter(({ id }) => !isBlocked(id))}
      keyExtractor={(creator) => creator.id}
      renderItem={({ item }) => <CreatorRow creator={item} onPress={onOpen} />}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.creatorResults}
      ListEmptyComponent={
        status === "loading" ? (
          <CreatorsSkeleton />
        ) : status === "error" ? (
          <ListError failure={list.failure} onRetry={list.retry} />
        ) : (
          <ListMessage
            icon="person-outline"
            title={t("discover.noCreators", { query })}
            message={t("discover.checkSpelling")}
          />
        )
      }
    />
  );
}

function CreatorsSkeleton() {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t("discover.loadingCreators")}
    >
      {[0, 1, 2, 3].map((index) => (
        <View key={index} style={styles.skeletonRow}>
          <View style={[styles.skeletonAvatar, { backgroundColor: colors.backgroundElement }]} />
          <View style={[styles.skeletonLine, { backgroundColor: colors.backgroundElement }]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  search: {
    paddingHorizontal: GRID_INSET,
    paddingTop: Space[2],
  },

  chips: {
    gap: Space[2],
    paddingHorizontal: GRID_INSET,
    paddingVertical: Space[3],
  },

  chip: {
    minHeight: ControlSize.minTouchTarget,
    justifyContent: "center",
    paddingHorizontal: Space[4],
    borderRadius: Radius.full,
    borderWidth: 1,
  },

  chipSelected: {
    borderColor: BrandColors.accent.primary,
    backgroundColor: BrandColors.accent.subtle,
  },

  chipLabel: {
    fontFamily: FontFamily.meta,
  },

  chipLabelSelected: {
    color: BrandColors.text.primary,
  },

  sections: {
    gap: Space[4],
    paddingTop: Space[2],
    marginBottom: Space[3],
  },

  section: {
    gap: Space[3],
  },

  sectionTitle: {
    paddingHorizontal: GRID_INSET,
  },

  creators: {
    gap: Space[2],
    paddingHorizontal: GRID_INSET - Space[1],
  },

  resultsTop: {
    height: Space[1],
  },

  creatorResults: {
    flexGrow: 1,
    paddingVertical: Space[2],
  },

  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
    minHeight: 64,
    paddingHorizontal: GRID_INSET,
  },

  skeletonAvatar: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
  },

  skeletonLine: {
    width: 140,
    height: 14,
    borderRadius: Radius.sm,
  },

  pressed: {
    opacity: 0.7,
  },
});
