import { supabase } from "@/lib/supabase";

/**
 * Supported interests for the initial WWOAH onboarding.
 * Keep these values aligned with the database RPC.
 */
export const ONBOARDING_INTERESTS = [
  "makeup",
  "skincare",
  "natural",
  "glam",
  "eyes",
  "lips",
] as const;

/** Discover, Recreate, Result, preferences and profile. */
export const ONBOARDING_STEPS = 5;

export type OnboardingInterest = (typeof ONBOARDING_INTERESTS)[number];

export type OnboardingState = {
  interests: string[];
  completedAt: string | null;
  isComplete: boolean;
};

const ALLOWED_INTERESTS: ReadonlySet<string> = new Set(ONBOARDING_INTERESTS);

/**
 * Reads onboarding preferences for the current user.
 *
 * The user_preferences RLS policy restricts this query
 * to the authenticated user's own record.
 */
export async function getOnboardingState(): Promise<OnboardingState> {
  const { data, error } = await supabase
    .from("user_preferences")
    .select("interests, onboarding_completed_at")
    .single();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error("We couldn't find your WWOAH preferences.");
  }

  return {
    interests: data.interests,
    completedAt: data.onboarding_completed_at,
    isComplete: data.onboarding_completed_at !== null,
  };
}

/**
 * Saves the selected interests and completes onboarding.
 *
 * The database RPC:
 * - Identifies the user through auth.uid().
 * - Validates the allowed interests.
 * - Updates only that user's preferences.
 * - Generates the completion timestamp on the server.
 *
 * No service-role key is used by the mobile application.
 */
export async function completeOnboarding(selectedInterests: readonly string[]): Promise<void> {
  const interests = [...new Set(selectedInterests)];

  const hasInvalidInterest = interests.some((interest) => !ALLOWED_INTERESTS.has(interest));

  if (hasInvalidInterest || interests.length > ONBOARDING_INTERESTS.length) {
    throw new Error("One or more selected interests are invalid.");
  }

  const { error } = await supabase.rpc("complete_onboarding", {
    p_interests: interests,
  });

  if (error) {
    throw error;
  }
}
