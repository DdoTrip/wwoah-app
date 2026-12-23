import { Alert } from "react-native";

import { MIN_AGE, RULES_VERSION } from "@/content/community-rules";
import i18n from "@/i18n";
import type { Router } from "@/lib/open-content";
import { supabase } from "@/lib/supabase";

/** Raised by posts and comments when their author has not accepted the rules (migration 017). */
const RULES_NOT_ACCEPTED = "PT428";

/** Raised by any public text with a word the rules do not allow (migration 018). */
const TEXT_REFUSED = "PT422";

export function isRulesError(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === RULES_NOT_ACCEPTED;
}

export function isTextRefused(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === TEXT_REFUSED;
}

/** Records that the viewer is old enough and accepts the current rules. */
export async function acceptRules(viewerId: string): Promise<void> {
  const { error } = await supabase
    .from("rules_acceptances")
    .upsert(
      { user_id: viewerId, version: RULES_VERSION, confirmed_min_age: MIN_AGE },
      { onConflict: "user_id,version", ignoreDuplicates: true },
    );

  if (error) {
    throw error;
  }
}

/** An acceptance with a lower age than today's does not count, as in migration 021. */
export async function hasAcceptedRules(viewerId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("rules_acceptances")
    .select("version")
    .eq("user_id", viewerId)
    .gte("confirmed_min_age", MIN_AGE)
    .limit(1);

  if (error) {
    throw error;
  }

  return data.length > 0;
}

/**
 * For accounts that reach a publish button without having accepted the
 * rules. `onLeave` closes whatever would cover the next screen.
 */
export function askToAcceptRules(router: Router, onLeave?: () => void): void {
  Alert.alert(i18n.t("rules.ask.title"), i18n.t("rules.ask.message"), [
    { text: i18n.t("rules.ask.notNow"), style: "cancel" },
    {
      text: i18n.t("rules.ask.read"),
      onPress: () => {
        onLeave?.();
        router.push("/community-rules");
      },
    },
  ]);
}
