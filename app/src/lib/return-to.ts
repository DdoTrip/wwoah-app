import type { Router } from "@/lib/open-content";

/**
 * Destinations that may be restored after authentication.
 * Unknown values always fall back to Home.
 */
const RETURN_ROUTES = {
  create: "/(tabs)/create",
  activity: "/(tabs)/(activity)/activity",
} as const;

export type ReturnTo = keyof typeof RETURN_ROUTES;

export function parseReturnTo(value: string | undefined): ReturnTo | undefined {
  return value === "create" || value === "activity" ? value : undefined;
}

/**
 * Ends sign-in, sign-up or onboarding. The screen that asked for an account
 * is still open underneath, with its video or profile: go back to it. The
 * route is only for when there is nothing underneath.
 */
export function leaveAuth(router: Router, returnTo: string | undefined): void {
  if (router.canDismiss()) {
    router.dismissAll();
  } else {
    router.replace(getReturnRoute(returnTo));
  }
}

export function getReturnRoute(value: string | undefined) {
  const returnTo = parseReturnTo(value);
  return returnTo ? RETURN_ROUTES[returnTo] : "/";
}
