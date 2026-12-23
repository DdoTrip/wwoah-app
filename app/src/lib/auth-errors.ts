import type { AuthError } from "@supabase/supabase-js";

/**
 * Text for the failures that say nothing about the account: no connection, or
 * too many requests. Null for the rest, which each screen explains without
 * revealing whether the account exists.
 */
export function requestErrorKey(
  error: AuthError | null,
): "common.errors.cannotConnect" | "common.errors.tooManyRequests" | null {
  if (error?.name === "AuthRetryableFetchError" && error.status === 0) {
    return "common.errors.cannotConnect";
  }

  return error?.code === "over_request_rate_limit" ? "common.errors.tooManyRequests" : null;
}
