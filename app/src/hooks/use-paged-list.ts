import { useCallback, useEffect, useRef, useState } from "react";

import { classifyRequestFailure, type RequestFailure } from "@/lib/network";

export type Page<Item, Cursor> = { items: Item[]; nextCursor: Cursor | null };

type ListState<Item, Cursor> = {
  key: string;
  status: "loading" | "ready" | "error";
  items: Item[];
  nextCursor: Cursor | null;
  pageCount: number;
  loadedAt: number;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  /** Why the last load, refresh or next page failed. */
  failure: RequestFailure | null;
};

/** Poster links last 30 minutes: reload a list before they expire. */
const MAX_AGE_MS = 25 * 60 * 1000;

function emptyState<Item, Cursor>(key: string): ListState<Item, Cursor> {
  return {
    key,
    status: "loading",
    items: [],
    nextCursor: null,
    pageCount: 0,
    loadedAt: 0,
    isRefreshing: false,
    isLoadingMore: false,
    failure: null,
  };
}

/**
 * A list loaded page by page. `key` says what it shows: when it changes, the
 * previous items disappear at once and late answers for them are dropped.
 * What is loaded stays visible when a refresh or a later page fails.
 */
export function usePagedList<Item, Cursor>({
  key,
  getId,
  load,
}: {
  key: string;
  getId: (item: Item) => string;
  load: (cursor: Cursor | null) => Promise<Page<Item, Cursor>>;
}) {
  const [state, setState] = useState<ListState<Item, Cursor>>(() => emptyState(key));
  const [attempt, setAttempt] = useState(0);
  const stateRef = useRef(state);
  const loadRef = useRef(load);
  const getIdRef = useRef(getId);
  const isLoadingMoreRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
    loadRef.current = load;
    getIdRef.current = getId;
  });

  useEffect(() => {
    let isActive = true;
    isLoadingMoreRef.current = false;

    loadRef.current(null).then(
      (page) => isActive && setState(firstPage(key, page)),
      (error: unknown) =>
        isActive &&
        setState({ ...emptyState(key), status: "error", failure: classifyRequestFailure(error) }),
    );

    return () => {
      isActive = false;
    };
  }, [key, attempt]);

  const reload = useCallback(
    async (isPull: boolean) => {
      if (isPull) {
        setState((latest) => (latest.key === key ? { ...latest, isRefreshing: true } : latest));
      }

      try {
        const page = await loadRef.current(null);

        setState((latest) => (latest.key === key ? firstPage(key, page) : latest));
      } catch (error) {
        setState((latest) =>
          latest.key === key
            ? { ...latest, isRefreshing: false, failure: classifyRequestFailure(error) }
            : latest,
        );
      }
    },
    [key],
  );

  /** Pull to refresh. */
  const refresh = useCallback(() => reload(true), [reload]);

  /**
   * The screen is visible again: pick up what changed. A longer list is left
   * alone, so the viewer does not lose their place, until its images expire.
   */
  const refreshOnFocus = useCallback(() => {
    const { key: loadedKey, status, pageCount, loadedAt } = stateRef.current;

    if (loadedKey !== key || status !== "ready") {
      return;
    }

    if (pageCount === 1 || Date.now() - loadedAt > MAX_AGE_MS) {
      void reload(false);
    }
  }, [key, reload]);

  const loadMore = useCallback(() => {
    const { key: loadedKey, status, nextCursor } = stateRef.current;

    if (isLoadingMoreRef.current || loadedKey !== key || status !== "ready" || !nextCursor) {
      return;
    }

    isLoadingMoreRef.current = true;
    setState((latest) =>
      latest.key === key ? { ...latest, isLoadingMore: true, failure: null } : latest,
    );

    loadRef
      .current(nextCursor)
      .then(
        (page) =>
          setState((latest) => {
            // Refreshed meanwhile: this page belongs to the previous list.
            if (latest.key !== key || latest.nextCursor !== nextCursor) {
              return latest;
            }

            const seen = new Set(latest.items.map(getIdRef.current));

            return {
              ...latest,
              items: [
                ...latest.items,
                ...page.items.filter((item) => !seen.has(getIdRef.current(item))),
              ],
              nextCursor: page.nextCursor,
              pageCount: latest.pageCount + 1,
              isLoadingMore: false,
            };
          }),
        (error: unknown) =>
          setState((latest) =>
            latest.key === key
              ? { ...latest, isLoadingMore: false, failure: classifyRequestFailure(error) }
              : latest,
          ),
      )
      .finally(() => {
        isLoadingMoreRef.current = false;
      });
  }, [key]);

  const retry = useCallback(() => {
    setState(emptyState(key));
    setAttempt((value) => value + 1);
  }, [key]);

  const current = state.key === key ? state : emptyState<Item, Cursor>(key);

  return {
    status: current.status,
    items: current.items,
    failure: current.failure,
    hasMore: current.nextCursor !== null,
    isRefreshing: current.isRefreshing,
    isLoadingMore: current.isLoadingMore,
    loadMore,
    refresh,
    refreshOnFocus,
    retry,
  };
}

function firstPage<Item, Cursor>(key: string, page: Page<Item, Cursor>): ListState<Item, Cursor> {
  return {
    ...emptyState<Item, Cursor>(key),
    status: "ready",
    items: page.items,
    nextCursor: page.nextCursor,
    pageCount: 1,
    loadedAt: Date.now(),
  };
}
