import { useSyncExternalStore } from "react";

import type { RecreateAttempt } from "@/lib/recreations";

/**
 * In-memory copy of the viewer's attempts, shared by the feed, the Recipe and
 * Recreate Mode so every Recreate button shows the same state at once.
 * Keyed by viewer, so switching accounts never shows someone else's progress.
 */

// undefined: not loaded yet. null: loaded, the viewer never started it.
type Entry = RecreateAttempt | null;

const attempts = new Map<string, Entry>();
const listeners = new Set<() => void>();

function entryKey(viewerId: string, postId: string): string {
  return `${viewerId}:${postId}`;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function setAttempts(viewerId: string, entries: Iterable<readonly [string, Entry]>): void {
  for (const [postId, attempt] of entries) {
    attempts.set(entryKey(viewerId, postId), attempt);
  }

  listeners.forEach((listener) => listener());
}

/** A completed attempt got its Result published, or deleted (null). */
export function linkResult(viewerId: string, postId: string, resultPostId: string | null): void {
  const current = attempts.get(entryKey(viewerId, postId));

  setAttempts(viewerId, [
    [postId, { isCompleted: true, currentStep: current?.currentStep ?? 1, resultPostId }],
  ]);
}

export function useRecreateAttempt(viewerId: string | null, postId: string | null) {
  const read = () => (viewerId && postId ? attempts.get(entryKey(viewerId, postId)) : undefined);

  return useSyncExternalStore(subscribe, read, read);
}
