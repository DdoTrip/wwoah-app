import type { Href } from "expo-router";

import { track } from "@/lib/analytics";
import { type PublishFailure, toPublishFailure, uploadPostMedia } from "@/lib/create-post";
import { type FeedPost, signPosterPaths } from "@/lib/feed";
import { markPostRemoved } from "@/lib/removed-content";
import { linkResult } from "@/lib/recreate-store";
import { fetchAttempt, type RecreateState } from "@/lib/recreations";
import type { ResultDraft } from "@/lib/result-draft";
import { supabase } from "@/lib/supabase";

/**
 * Results: the video of a completed recreation, linked to its original.
 *
 * publish_result (migration 012) owns the rules: the attempt is completed and
 * belongs to the viewer, the video is theirs, and each look has one Result.
 */

/** Keep aligned with publish_result. */
export const MAX_RESULT_CAPTION = 300;

/** "unavailable": the original is gone or this viewer may no longer see it. */
export type ResultFailure = PublishFailure | "unavailable";

export type PublishResultOutcome =
  | { status: "published"; postId: string }
  /** Published before, e.g. from another phone. */
  | { status: "already_published"; postId: string }
  | { status: "failed"; reason: ResultFailure };

const UNIQUE_VIOLATION = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";

/**
 * Uploads the video and publishes the Result. Safe to call again with the
 * same draft: nothing is uploaded or created twice.
 */
export async function publishResult(
  viewerId: string,
  originalPostId: string,
  draft: ResultDraft,
  onProgress?: (fraction: number) => void,
): Promise<PublishResultOutcome> {
  const { postId, video } = draft;
  const caption = draft.caption.trim();

  try {
    if (!video) {
      return { status: "failed", reason: "invalid" };
    }

    const { videoPath, posterPath } = await uploadPostMedia(viewerId, postId, video, onProgress);

    const { error } = await supabase.rpc("publish_result", {
      p_original_post_id: originalPostId,
      p_post_id: postId,
      p_video_path: videoPath,
      p_poster_path: posterPath,
      p_caption: caption.length > 0 ? caption : null,
    });

    if (error?.code === UNIQUE_VIOLATION) {
      const attempt = await fetchAttempt(viewerId, originalPostId);

      if (attempt?.resultPostId) {
        linkResult(viewerId, originalPostId, attempt.resultPostId);

        return { status: "already_published", postId: attempt.resultPostId };
      }
    }

    if (error) {
      throw error;
    }

    linkResult(viewerId, originalPostId, postId);
    track("result_published", {
      original_post_id: originalPostId,
      has_caption: caption.length > 0,
      has_poster: posterPath !== null,
    });

    return { status: "published", postId };
  } catch (error: unknown) {
    const { code } = (error ?? {}) as { code?: string };
    const reason = code === INSUFFICIENT_PRIVILEGE ? "unavailable" : toPublishFailure(error);

    track("post_publish_failed", { reason, kind: "result" });

    return { status: "failed", reason };
  }
}

/**
 * Deletes the viewer's own video, with its WOAHs and comments. The files stay
 * in Storage until the backend cleanup: clients may not delete objects.
 *
 * - A tutorial takes its Recipe with it. Other people's Results stay, without
 *   a link to it.
 * - After a Result, the look goes back to "Show your result".
 */
export async function deleteOwnPost(
  viewerId: string,
  post: Pick<FeedPost, "id" | "isResult" | "resultOf">,
): Promise<void> {
  // A video that was already gone deletes no row, which is just as good.
  const { error } = await supabase
    .from("posts")
    .delete()
    .eq("id", post.id)
    .eq("author_id", viewerId);

  if (error) {
    throw error;
  }

  markPostRemoved(post.id);

  if (post.resultOf) {
    linkResult(viewerId, post.resultOf.postId, null);
  }

  track(post.isResult ? "result_deleted" : "post_deleted");
}

export const LOOK_RESULTS_LIMIT = 12;

export type LookResult = {
  postId: string;
  username: string | null;
  posterUrl: string | null;
};

type LookResultRow = {
  result: {
    id: string;
    poster_path: string | null;
    author: { username: string | null } | null;
  };
};

/** Other people's published Results of one look, newest first. */
export async function fetchLookResults(
  originalPostId: string,
  viewerId: string | null,
): Promise<LookResult[]> {
  let query = supabase
    .from("recreations")
    .select(
      `result:posts!recreations_result_post_id_fkey!inner(
         id, created_at, poster_path, author:profiles!posts_author_id_fkey(username))`,
    )
    .eq("original_post_id", originalPostId)
    .eq("result.is_published", true)
    .order("result(created_at)", { ascending: false })
    .limit(LOOK_RESULTS_LIMIT);

  if (viewerId) {
    query = query.neq("user_id", viewerId);
  }

  const { data, error } = await query.returns<LookResultRow[]>();

  if (error) {
    throw error;
  }

  const posterUrls = await signPosterPaths(
    data.flatMap(({ result }) => (result.poster_path ? [result.poster_path] : [])),
  );

  return data.map(({ result }) => ({
    postId: result.id,
    username: result.author?.username ?? null,
    posterUrl: result.poster_path ? (posterUrls.get(result.poster_path) ?? null) : null,
  }));
}

/**
 * Where "Show your result" and "View your result" lead. Null while the look
 * is not completed: those states belong to the Recipe and Recreate Mode.
 */
export function resultHref(
  originalPostId: string,
  state: RecreateState,
  resultPostId: string | null,
): Href | null {
  if (state === "completed") {
    return { pathname: "/result/new/[postId]", params: { postId: originalPostId } };
  }

  return state === "result_published" && resultPostId
    ? { pathname: "/result/[postId]", params: { postId: resultPostId } }
    : null;
}
