import type { PostgrestError } from "@supabase/supabase-js";

import i18n from "@/i18n";
import { fetchViewerFollowStates, type FollowState } from "@/lib/follow";
import { isTextRefused } from "@/lib/rules";
import { supabase } from "@/lib/supabase";

/**
 * Keep these limits aligned with the constraints on public.profiles.
 */
export const PROFILE_LIMITS = {
  usernameMin: 3,
  usernameMax: 30,
  displayName: 50,
  bio: 160,
} as const;

const USERNAME_PATTERN = /^[a-z0-9._]+$/;
const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";

export type Profile = {
  id: string;
  username: string | null;
  displayName: string | null;
  bio: string | null;
  avatarPath: string | null;
};

export type ProfileInput = {
  username: string;
  displayName: string;
  bio: string;
};

export type ProfileFieldErrors = Partial<Record<keyof ProfileInput, string>>;

type ProfileRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_path: string | null;
};

const PROFILE_COLUMNS = "id, username, display_name, bio, avatar_path";

function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    avatarPath: row.avatar_path,
  };
}

/** Usernames are stored in lowercase so public URLs stay canonical. */
export function normalizeProfileInput(input: ProfileInput): ProfileInput {
  return {
    username: input.username.trim().toLowerCase(),
    displayName: input.displayName.trim(),
    bio: input.bio.trim(),
  };
}

/** Counts characters like PostgreSQL char_length (code points, not UTF-16 units). */
function characterCount(value: string): number {
  return [...value].length;
}

/**
 * Usability checks only. The database constraints and RLS remain authoritative.
 */
export function validateProfileInput(input: ProfileInput): ProfileFieldErrors {
  const { username, displayName, bio } = normalizeProfileInput(input);
  const errors: ProfileFieldErrors = {};

  if (!username) {
    errors.username = i18n.t("profile.edit.errors.usernameMissing");
  } else if (
    username.length < PROFILE_LIMITS.usernameMin ||
    username.length > PROFILE_LIMITS.usernameMax
  ) {
    errors.username = i18n.t("profile.edit.errors.usernameLength", {
      min: PROFILE_LIMITS.usernameMin,
      max: PROFILE_LIMITS.usernameMax,
    });
  } else if (!USERNAME_PATTERN.test(username)) {
    errors.username = i18n.t("profile.edit.errors.usernameCharacters");
  }

  if (characterCount(displayName) > PROFILE_LIMITS.displayName) {
    errors.displayName = i18n.t("profile.edit.errors.tooLong", { max: PROFILE_LIMITS.displayName });
  }

  if (characterCount(bio) > PROFILE_LIMITS.bio) {
    errors.bio = i18n.t("profile.edit.errors.tooLong", { max: PROFILE_LIMITS.bio });
  }

  return errors;
}

export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .single<ProfileRow>();

  if (error) {
    throw error;
  }

  return toProfile(data);
}

export type ProfileTotals = { followers: number; following: number; woahs: number };

export type PublicProfile = Profile & {
  isPrivate: boolean;
  /** The signed-in viewer's relationship; always "none" for guests. */
  viewerFollow: FollowState;
  /** Null when they could not be loaded: the profile is still useful. */
  totals: ProfileTotals | null;
};

/**
 * Counts come from the server: a private account hides who its followers
 * are, so counting the visible rows would give wrong numbers.
 */
export async function fetchProfileTotals(profileId: string): Promise<ProfileTotals | null> {
  const { data, error } = await supabase
    .rpc("profile_totals", { p_profile_id: profileId })
    .maybeSingle<ProfileTotals>();

  return error ? null : data;
}

/** Any profile as `viewerId` sees it. Null when it does not exist. */
export async function fetchPublicProfile(
  profileId: string,
  viewerId: string | null,
): Promise<PublicProfile | null> {
  const [profile, totals, follows] = await Promise.all([
    supabase
      .from("profiles")
      .select(`${PROFILE_COLUMNS}, is_private`)
      .eq("id", profileId)
      .maybeSingle<ProfileRow & { is_private: boolean }>(),
    fetchProfileTotals(profileId),
    viewerId ? fetchViewerFollowStates(viewerId, [profileId]) : null,
  ]);

  if (profile.error) {
    throw profile.error;
  }

  return profile.data
    ? {
        ...toProfile(profile.data),
        isPrivate: profile.data.is_private,
        viewerFollow: follows?.get(profileId) ?? "none",
        totals,
      }
    : null;
}

export type UpdateProfileResult =
  | { status: "saved"; profile: Profile }
  | { status: "username_taken" }
  | { status: "invalid" }
  | { status: "text_refused" };

function isConstraintError(error: PostgrestError, code: string): boolean {
  return error.code === code;
}

export async function updateProfile(
  userId: string,
  input: ProfileInput,
): Promise<UpdateProfileResult> {
  const { username, displayName, bio } = normalizeProfileInput(input);

  const { data, error } = await supabase
    .from("profiles")
    .update({
      username,
      display_name: displayName || null,
      bio: bio || null,
    })
    .eq("id", userId)
    .select(PROFILE_COLUMNS)
    .single<ProfileRow>();

  if (error) {
    if (isConstraintError(error, UNIQUE_VIOLATION)) {
      return { status: "username_taken" };
    }

    if (isConstraintError(error, CHECK_VIOLATION)) {
      return { status: "invalid" };
    }

    if (isTextRefused(error)) {
      return { status: "text_refused" };
    }

    throw error;
  }

  return { status: "saved", profile: toProfile(data) };
}
