import { supabase } from "@/lib/supabase";

/**
 * The signed-in viewer's Recreate attempts.
 *
 * One attempt per person and tutorial (migration 011). The database owns the
 * dates and the rules: clients may only start an attempt, move its step and
 * complete it, and RLS keeps unfinished attempts private to their owner.
 */

/** Recreate lifecycle from the Day 2 UX contract. */
export type RecreateState = "not_started" | "in_progress" | "completed" | "result_published";

export type RecreateAttempt = {
  isCompleted: boolean;
  /** Last saved step, starting at 1. */
  currentStep: number;
  resultPostId: string | null;
};

type AttemptRow = {
  original_post_id: string;
  status: "planned" | "in_progress" | "completed";
  current_step: number;
  result_post_id: string | null;
};

const ATTEMPT_COLUMNS = "original_post_id, status, current_step, result_post_id";

/** Postgres unique_violation: the attempt already exists. */
const UNIQUE_VIOLATION = "23505";

function toAttempt(row: AttemptRow): RecreateAttempt {
  return {
    isCompleted: row.status === "completed",
    currentStep: row.current_step,
    resultPostId: row.result_post_id,
  };
}

export function recreateState(attempt: RecreateAttempt | null): RecreateState {
  if (!attempt) {
    return "not_started";
  }

  if (!attempt.isCompleted) {
    return "in_progress";
  }

  return attempt.resultPostId ? "result_published" : "completed";
}

/** The viewer's attempts for these tutorials, keyed by tutorial post id. */
export async function fetchAttempts(
  viewerId: string,
  postIds: string[],
): Promise<Map<string, RecreateAttempt>> {
  if (postIds.length === 0) {
    return new Map();
  }

  const { data, error } = await supabase
    .from("recreations")
    .select(ATTEMPT_COLUMNS)
    // RLS also shows other people's published recreations.
    .eq("user_id", viewerId)
    .in("original_post_id", postIds)
    .returns<AttemptRow[]>();

  if (error) {
    throw error;
  }

  return new Map(data.map((row) => [row.original_post_id, toAttempt(row)]));
}

export async function fetchAttempt(
  viewerId: string,
  postId: string,
): Promise<RecreateAttempt | null> {
  return (await fetchAttempts(viewerId, [postId])).get(postId) ?? null;
}

/**
 * Starts the attempt, or returns the existing one: a retried request or a
 * second device never creates a duplicate nor loses progress.
 */
export async function startAttempt(
  viewerId: string,
  postId: string,
): Promise<{ attempt: RecreateAttempt; isNew: boolean }> {
  const { data, error } = await supabase
    .from("recreations")
    .insert({ user_id: viewerId, original_post_id: postId })
    .select(ATTEMPT_COLUMNS)
    .single<AttemptRow>();

  if (!error) {
    return { attempt: toAttempt(data), isNew: true };
  }

  if (error.code !== UNIQUE_VIOLATION) {
    throw error;
  }

  const existing = await fetchAttempt(viewerId, postId);

  if (!existing) {
    throw error;
  }

  return { attempt: existing, isNew: false };
}

async function updateAttempt(
  viewerId: string,
  postId: string,
  changes: { current_step: number } | { status: "completed" },
): Promise<RecreateAttempt> {
  // single(): an update that matches no row must fail, not look saved.
  const { data, error } = await supabase
    .from("recreations")
    .update(changes)
    .eq("user_id", viewerId)
    .eq("original_post_id", postId)
    .select(ATTEMPT_COLUMNS)
    .single<AttemptRow>();

  if (error) {
    throw error;
  }

  return toAttempt(data);
}

export function saveStep(viewerId: string, postId: string, step: number) {
  return updateAttempt(viewerId, postId, { current_step: step });
}

export function completeAttempt(viewerId: string, postId: string) {
  return updateAttempt(viewerId, postId, { status: "completed" });
}
