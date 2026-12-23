import { supabase } from "@/lib/supabase";

/**
 * Follow relationships of the signed-in viewer.
 *
 * Public accounts are followed directly (follows). Private accounts get a
 * follow request (follow_requests) that their owner accepts. RLS enforces
 * both rules; the client only picks the right table.
 */

export type FollowState = "none" | "following" | "requested";

/** Postgres unique_violation: the row already exists, which is the goal. */
const UNIQUE_VIOLATION = "23505";

/** The viewer's follow state for each of these creators. */
export async function fetchViewerFollowStates(
  viewerId: string,
  creatorIds: string[],
): Promise<Map<string, FollowState>> {
  const states = new Map<string, FollowState>();
  const ids = [...new Set(creatorIds)].filter((id) => id && id !== viewerId);

  if (ids.length === 0) {
    return states;
  }

  const [follows, requests] = await Promise.all([
    supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", viewerId)
      .in("following_id", ids),
    supabase
      .from("follow_requests")
      .select("target_id")
      .eq("requester_id", viewerId)
      .in("target_id", ids),
  ]);

  if (follows.error) {
    throw follows.error;
  }

  if (requests.error) {
    throw requests.error;
  }

  for (const row of requests.data) {
    states.set(row.target_id as string, "requested");
  }

  // An accepted follow wins over a stale request.
  for (const row of follows.data) {
    states.set(row.following_id as string, "following");
  }

  return states;
}

/**
 * Follows a public account, or asks to follow a private one.
 * Returns the resulting state; retrying is safe.
 */
export async function followCreator(
  viewerId: string,
  creator: { id: string; isPrivate?: boolean },
): Promise<FollowState> {
  const isPrivate = creator.isPrivate ?? (await fetchIsPrivate(creator.id));
  const { error } = isPrivate
    ? await supabase
        .from("follow_requests")
        .insert({ requester_id: viewerId, target_id: creator.id })
    : await supabase.from("follows").insert({ follower_id: viewerId, following_id: creator.id });

  if (error && error.code !== UNIQUE_VIOLATION) {
    throw error;
  }

  return isPrivate ? "requested" : "following";
}

async function fetchIsPrivate(profileId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("profiles")
    .select("is_private")
    .eq("id", profileId)
    .single();

  if (error) {
    throw error;
  }

  return data.is_private as boolean;
}

/** Unfollows, or cancels a pending request. Removing nothing is not an error. */
export async function unfollowCreator(viewerId: string, creatorId: string): Promise<void> {
  const [follows, requests] = await Promise.all([
    supabase.from("follows").delete().eq("follower_id", viewerId).eq("following_id", creatorId),
    supabase
      .from("follow_requests")
      .delete()
      .eq("requester_id", viewerId)
      .eq("target_id", creatorId),
  ]);

  if (follows.error) {
    throw follows.error;
  }

  if (requests.error) {
    throw requests.error;
  }
}
