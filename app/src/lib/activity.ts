import { useSyncExternalStore } from "react";

import { getAvatarUrl } from "@/lib/avatar";
import { signPosterPaths } from "@/lib/feed";
import { supabase } from "@/lib/supabase";

/**
 * Activity: what others did with the viewer's looks and account. The server
 * derives it from WOAHs, comments, follows and Results (migration 013).
 */

export const ACTIVITY_PAGE_SIZE = 30;

export type ActivityKind = "woah" | "comment" | "follow" | "result";

export type ActivityItem = {
  id: string;
  kind: ActivityKind;
  createdAt: string;
  actor: { id: string; username: string | null; avatarUrl: string | null };
  /** The viewer's look or, for "result", the other person's Result. */
  post: { id: string; caption: string | null; posterUrl: string | null; isResult: boolean } | null;
  comment: string | null;
};

export type ActivityCursor = { createdAt: string; id: string };

type ActivityRow = {
  id: string;
  kind: ActivityKind;
  created_at: string;
  actor_id: string;
  actor_username: string | null;
  actor_avatar_path: string | null;
  post_id: string | null;
  post_caption: string | null;
  post_poster_path: string | null;
  post_is_result: boolean;
  comment_body: string | null;
};

export async function fetchActivity(
  cursor: ActivityCursor | null,
): Promise<{ items: ActivityItem[]; nextCursor: ActivityCursor | null }> {
  const { data, error } = await supabase.rpc("list_activity", {
    p_before: cursor?.createdAt ?? null,
    p_before_id: cursor?.id ?? null,
    p_limit: ACTIVITY_PAGE_SIZE + 1,
  });

  if (error) {
    throw error;
  }

  const rows = data as ActivityRow[];
  const page = rows.slice(0, ACTIVITY_PAGE_SIZE);
  const last = page.at(-1);
  const posterUrls = await signPosterPaths([
    ...new Set(page.flatMap((row) => (row.post_poster_path ? [row.post_poster_path] : []))),
  ]);

  return {
    items: page.map((row) => ({
      id: row.id,
      kind: row.kind,
      createdAt: row.created_at,
      actor: {
        id: row.actor_id,
        username: row.actor_username,
        avatarUrl: getAvatarUrl(row.actor_avatar_path),
      },
      post: row.post_id
        ? {
            id: row.post_id,
            caption: row.post_caption,
            posterUrl: row.post_poster_path ? (posterUrls.get(row.post_poster_path) ?? null) : null,
            isResult: row.post_is_result,
          }
        : null,
      comment: row.comment_body,
    })),
    nextCursor:
      rows.length > ACTIVITY_PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

/** When the viewer last looked at Activity. */
export async function fetchActivitySeenAt(viewerId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("user_preferences")
    .select("activity_seen_at")
    .eq("user_id", viewerId)
    .maybeSingle<{ activity_seen_at: string }>();

  // Only used to mark what is new: without it nothing is marked.
  return error ? null : (data?.activity_seen_at ?? null);
}

// --- Unread badge -----------------------------------------------------------

type Unread = { viewerId: string | null; count: number };

let unread: Unread = { viewerId: null, count: 0 };
const listeners = new Set<() => void>();

function setUnread(next: Unread): void {
  unread = next;
  listeners.forEach((listener) => listener());
}

/** The server counts up to 10. A failure keeps the last known badge. */
export async function refreshUnreadActivity(viewerId: string | null): Promise<void> {
  if (!viewerId) {
    setUnread({ viewerId: null, count: 0 });
    return;
  }

  const { data, error } = await supabase.rpc("unread_activity_count");

  if (!error) {
    setUnread({ viewerId, count: data as number });
  }
}

/** Everything up to `newest` has been shown. */
export async function markActivitySeen(viewerId: string, newest: string): Promise<void> {
  const { error } = await supabase.rpc("mark_activity_seen", { p_until: newest });

  if (!error) {
    await refreshUnreadActivity(viewerId);
  }
}

export function useUnreadActivity(viewerId: string | null): number {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    () => unread,
    () => unread,
  );

  // Never another account's count.
  return current.viewerId === viewerId ? current.count : 0;
}
