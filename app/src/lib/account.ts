import { FunctionsFetchError } from "@supabase/supabase-js";

import { classifyRequestFailure } from "@/lib/network";
import { createReauthenticationClient, supabase } from "@/lib/supabase";

export type AccountDeletion = "deleted" | "wrong_password" | "offline" | "failed";

/** What this phone keeps about an account has its id in the key. */
function forgetLocalData(userId: string): void {
  const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));

  for (const key of keys) {
    if (key?.includes(userId)) {
      localStorage.removeItem(key);
    }
  }
}

/**
 * Deletes the viewer's account for good: profile, videos, comments and
 * files. The server only accepts a session that has just typed the
 * password, so a phone left unlocked is not enough.
 */
export async function deleteAccount(
  userId: string,
  email: string,
  password: string,
): Promise<AccountDeletion> {
  const client = createReauthenticationClient();

  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });

    if (error) {
      if (error.code === "invalid_credentials") {
        return "wrong_password";
      }

      return classifyRequestFailure(error) === "offline" ? "offline" : "failed";
    }

    // Never delete anything other than the account on screen.
    if (data.user.id !== userId) {
      return "failed";
    }

    const { error: deletionError } = await client.functions.invoke("delete-account", {
      method: "POST",
    });

    if (deletionError) {
      await client.auth.signOut({ scope: "local" });

      return deletionError instanceof FunctionsFetchError ? "offline" : "failed";
    }
  } catch (error: unknown) {
    return classifyRequestFailure(error) === "offline" ? "offline" : "failed";
  }

  forgetLocalData(userId);
  // The session died with the account: this only clears it from the phone.
  await supabase.auth.signOut({ scope: "local" });

  return "deleted";
}
