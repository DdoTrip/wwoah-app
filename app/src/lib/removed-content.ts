import { useCallback, useSyncExternalStore } from "react";

/**
 * What the viewer deleted or blocked in this session. Lists that were already
 * loaded use it to stop showing it without reloading. From then on the server
 * leaves it out on its own.
 */

type IdSet = ReturnType<typeof createIdSet>;

function createIdSet() {
  let ids: ReadonlySet<string> = new Set();
  const listeners = new Set<() => void>();

  const read = () => ids;
  const replace = (next: ReadonlySet<string>) => {
    ids = next;
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  };

  return {
    add: (id: string) => replace(new Set([...ids, id])),
    remove: (id: string) => replace(new Set([...ids].filter((item) => item !== id))),
    read,
    subscribe,
  };
}

function useIdSet({ read, subscribe }: IdSet): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, read, read);
}

const removedPosts = createIdSet();
const blocks = createIdSet();

export const markPostRemoved = removedPosts.add;

export function useRemovedPosts(): ReadonlySet<string> {
  return useIdSet(removedPosts);
}

/** A block belongs to one account: another one on this phone must ignore it. */
const blockKey = (viewerId: string | null, userId: string) => `${viewerId}:${userId}`;

export function markBlocked(viewerId: string, userId: string): void {
  blocks.add(blockKey(viewerId, userId));
}

export function unmarkBlocked(viewerId: string, userId: string): void {
  blocks.remove(blockKey(viewerId, userId));
}

/** Says whether the viewer has blocked someone in this session. */
export function useIsBlocked(viewerId: string | null): (userId: string) => boolean {
  const blocked = useIdSet(blocks);

  return useCallback(
    (userId: string) => blocked.has(blockKey(viewerId, userId)),
    [blocked, viewerId],
  );
}
