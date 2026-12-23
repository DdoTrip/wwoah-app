import { getAvatarUrl } from "@/lib/avatar";
import type { CreatorSummary } from "@/lib/looks";
import { sendLoadedChange } from "@/lib/loaded-posts";
import { classifyRequestFailure } from "@/lib/network";
import { markBlocked, unmarkBlocked } from "@/lib/removed-content";
import { supabase } from "@/lib/supabase";

/**
 * Reports and blocks (migration 015). Reports can be sent but never read
 * back, and a block is applied by RLS in both directions.
 */

/** What can be reported, and who is behind it. */
export type SafetyTarget = {
  type: "post" | "comment" | "profile";
  id: string;
  userId: string;
  username: string | null;
};

/** Keep them aligned with reports_reason_valid. */
export const REPORT_REASONS = [
  "spam",
  "harassment",
  "sexual",
  "violence",
  "child_safety",
  "unsafe_look",
  "impersonation",
  "copyright",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_DETAILS_MAX_LENGTH = 500;

export type SafetyFailure = "offline" | "gone" | "limit" | "server";

/** Why a report or a block failed, as far as the UI needs to know. */
export function classifySafetyFailure(error: unknown): SafetyFailure {
  const code =
    typeof error === "object" && error !== null && "code" in error ? error.code : undefined;

  switch (code) {
    case "PT404":
      return "gone";
    case "PT429":
      return "limit";
    default:
      return classifyRequestFailure(error);
  }
}

export async function reportContent(
  target: SafetyTarget,
  reason: ReportReason,
  details: string,
): Promise<void> {
  const { error } = await supabase.rpc("report_content", {
    p_target_type: target.type,
    p_target_id: target.id,
    p_reason: reason,
    p_details: details.trim() || null,
  });

  if (error) {
    throw error;
  }
}

/** Blocks someone and takes them out of what is already loaded. */
export async function blockProfile(viewerId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc("block_profile", { p_profile_id: userId });

  if (error) {
    throw error;
  }

  // The server also ended the follow.
  sendLoadedChange(viewerId, { type: "follow", creatorId: userId, state: "none" });
  markBlocked(viewerId, userId);
}

export async function unblockProfile(viewerId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from("blocks")
    .delete()
    .eq("blocker_id", viewerId)
    .eq("blocked_id", userId);

  if (error) {
    throw error;
  }

  unmarkBlocked(viewerId, userId);
}

export type BlockedProfile = Omit<CreatorSummary, "username"> & { username: string | null };

type BlockedRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_path: string | null;
};

/** Who the viewer has blocked, last blocked first. */
export async function fetchBlockedProfiles(): Promise<BlockedProfile[]> {
  const { data, error } = await supabase.rpc("list_blocked_profiles").returns<BlockedRow[]>();

  if (error) {
    throw error;
  }

  return (data as BlockedRow[]).map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: getAvatarUrl(row.avatar_path),
  }));
}
