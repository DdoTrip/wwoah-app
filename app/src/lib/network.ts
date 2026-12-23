/**
 * Why a request failed, as far as the UI needs to know.
 *
 * - "offline": the request never reached the server (no connection, server
 *   unreachable). Loaded content stays visible and the user can retry.
 * - "server": the server answered with an error.
 *
 * This is inferred from the failed request itself. The device network state
 * (hooks/use-connectivity.ts) takes precedence once the OS reports it.
 */
export type RequestFailure = "offline" | "server";

// Messages produced by fetch when no response arrives (Expo, React Native, web
// browsers and Safari). supabase-js forwards them as "<ErrorName>: <message>".
const NETWORK_ERROR_PATTERN =
  /fetch failed|network request failed|failed to fetch|load failed|networkerror|internet connection appears to be offline|could not connect|connection was lost/i;

function readMessage(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const { message } = error as { message: unknown };

    return typeof message === "string" ? message : "";
  }

  return "";
}

export function classifyRequestFailure(error: unknown): RequestFailure {
  return NETWORK_ERROR_PATTERN.test(readMessage(error)) ? "offline" : "server";
}
