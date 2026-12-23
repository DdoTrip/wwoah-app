import type { SafetyTarget } from "@/lib/safety";

/**
 * What a guest asked for before signing in: WOAH, Save, Follow, comment,
 * Recreate, or report and block.
 *
 * Kept in memory only: it survives the sign-in / sign-up screens but not an
 * app restart, and expires so an old tap is never applied by surprise.
 */

export type SocialKind = "woah" | "save";

export type PendingSocialAction =
  | { kind: SocialKind; postId: string }
  | { kind: "follow"; creatorId: string }
  /** Reopen a post's comments so the viewer can write the comment. */
  | { kind: "comments"; postId: string }
  /** Reopen the Recipe the viewer wanted to recreate. */
  | { kind: "recreate"; postId: string }
  /** Reopen the menu to report or block. */
  | { kind: "safety"; target: SafetyTarget };

const MAX_AGE_MS = 15 * 60 * 1000;

let pending: { action: PendingSocialAction; createdAt: number } | null = null;

export function setPendingSocialAction(action: PendingSocialAction): void {
  pending = { action, createdAt: Date.now() };
}

/**
 * Returns the pending action once, or null if there is none or it expired.
 * With `kinds`, an action of another kind is left for who can finish it.
 */
export function takePendingSocialAction(
  kinds?: PendingSocialAction["kind"][],
): PendingSocialAction | null {
  const current = pending;

  if (current && kinds && !kinds.includes(current.action.kind)) {
    return null;
  }

  pending = null;

  if (!current || Date.now() - current.createdAt > MAX_AGE_MS) {
    return null;
  }

  return current.action;
}
