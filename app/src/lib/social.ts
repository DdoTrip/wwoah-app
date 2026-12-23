import { supabase } from "@/lib/supabase";

/**
 * Persistent social actions of the signed-in viewer (WOAH and Save).
 *
 * RLS is the barrier: a row can only be written as the signed-in user and
 * only on a post they may read. Writes are idempotent so a retried request
 * never fails because the previous one already landed.
 */

export type ViewerPostFlags = {
  woahed: Set<string>;
  saved: Set<string>;
};

/** Postgres unique_violation: the row already exists, which is the goal. */
const UNIQUE_VIOLATION = "23505";

/** Which of these posts the viewer has given a WOAH or saved. */
export async function fetchViewerPostFlags(
  viewerId: string,
  postIds: string[],
): Promise<ViewerPostFlags> {
  if (postIds.length === 0) {
    return { woahed: new Set(), saved: new Set() };
  }

  const [woahs, saves] = await Promise.all([
    supabase.from("woahs").select("post_id").eq("user_id", viewerId).in("post_id", postIds),
    supabase.from("saves").select("post_id").eq("user_id", viewerId).in("post_id", postIds),
  ]);

  if (woahs.error) {
    throw woahs.error;
  }

  if (saves.error) {
    throw saves.error;
  }

  return {
    woahed: new Set(woahs.data.map((row) => row.post_id as string)),
    saved: new Set(saves.data.map((row) => row.post_id as string)),
  };
}

type SocialTable = "woahs" | "saves";

async function setRow(
  table: SocialTable,
  viewerId: string,
  postId: string,
  active: boolean,
): Promise<void> {
  if (active) {
    const { error } = await supabase.from(table).insert({ user_id: viewerId, post_id: postId });

    if (error && error.code !== UNIQUE_VIOLATION) {
      throw error;
    }

    return;
  }

  // Deleting a row that is already gone is a no-op, not an error.
  const { error } = await supabase
    .from(table)
    .delete()
    .eq("user_id", viewerId)
    .eq("post_id", postId);

  if (error) {
    throw error;
  }
}

export function setWoah(viewerId: string, postId: string, active: boolean): Promise<void> {
  return setRow("woahs", viewerId, postId, active);
}

export function setSaved(viewerId: string, postId: string, active: boolean): Promise<void> {
  return setRow("saves", viewerId, postId, active);
}
