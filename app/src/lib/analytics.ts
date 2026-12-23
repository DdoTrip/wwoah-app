import Constants from "expo-constants";
import PostHog from "posthog-react-native";
import { Platform } from "react-native";

import { readUsageConsent, saveUsageConsent } from "@/lib/usage-consent";

/**
 * Product analytics (Blueprint, section 10).
 *
 * Nothing leaves the phone, and nothing is stored on it, until the person
 * says yes. Events go to PostHog in the EU under a random id for this
 * installation: never the account id, an email, a name or free text. Ids of
 * other people's public content are fine; ids of what the person publishes,
 * reports or blocks are not, because they lead back to the account.
 *
 * Without EXPO_PUBLIC_POSTHOG_KEY events are only logged in development.
 */

export type AnalyticsEvent =
  | "app_opened"
  | "signup_started"
  | "signup_completed"
  | "login_completed"
  | "onboarding_completed"
  | "post_viewed"
  | "recipe_opened"
  | "recipe_step_viewed"
  | "recreate_click"
  | "recreate_started"
  | "recreate_resumed"
  | "recreate_completed"
  | "recreate_abandoned"
  | "result_creation_started"
  | "result_published"
  | "result_deleted"
  | "post_deleted"
  | "post_creation_started"
  | "post_published"
  | "post_publish_failed"
  | "woah_added"
  | "woah_removed"
  | "post_saved"
  | "post_unsaved"
  | "follow_created"
  | "follow_removed"
  | "comments_opened"
  | "comment_created"
  | "comment_deleted"
  | "discover_opened"
  | "search_performed"
  | "creator_profile_viewed"
  | "activity_opened"
  | "content_reported"
  | "user_blocked"
  | "user_unblocked"
  | "account_deleted";

export type AnalyticsProps = Record<string, string | number | boolean | null>;

const PROJECT_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? "https://eu.i.posthog.com";

export const IS_ANALYTICS_AVAILABLE = Boolean(PROJECT_KEY);

type PendingEvent = { event: AnalyticsEvent; props: AnalyticsProps; timestamp: Date };

/** Keeps the start of the first visit, in memory, until the person answers. */
const MAX_PENDING = 50;
let pending: PendingEvent[] = [];
let client: PostHog | null = null;

function getClient(): PostHog | null {
  if (!PROJECT_KEY || readUsageConsent() !== "granted") {
    return null;
  }

  client ??= new PostHog(PROJECT_KEY, {
    host: HOST,
    customStorage: localStorage,
    // People name their phones after themselves.
    customAppProperties: ({ $device_name: _, ...properties }) => ({
      ...properties,
      $app_version: Constants.expoConfig?.version ?? null,
    }),
    personProfiles: "never",
    disableGeoip: true,
    captureAppLifecycleEvents: false,
    // Only events: no flags, surveys or remote settings to download.
    preloadFeatureFlags: false,
    disableRemoteFeatureFlags: true,
    disableRemoteConfig: true,
    disableSurveys: true,
  });

  return client;
}

export function track(event: AnalyticsEvent, props: AnalyticsProps = {}): void {
  if (__DEV__) {
    console.debug(`[analytics] ${event}`, props);
  }

  const properties = { ...props, platform: Platform.OS };
  const consent = readUsageConsent();

  if (consent === "granted") {
    getClient()?.capture(event, properties);
  } else if (consent === null && IS_ANALYTICS_AVAILABLE && pending.length < MAX_PENDING) {
    pending.push({ event, props: properties, timestamp: new Date() });
  }
}

export function allowAnalytics(): void {
  saveUsageConsent("granted");

  const posthog = getClient();

  void posthog?.optIn();
  pending.forEach(({ event, props, timestamp }) => posthog?.capture(event, props, { timestamp }));
  pending = [];
}

/** Stops sending and forgets the id of this installation. */
export function denyAnalytics(): void {
  const posthog = getClient();

  saveUsageConsent("denied");
  pending = [];
  posthog?.reset();
  void posthog?.optOut();
}

const viewedPostIds = new Set<string>();

/** Tracks post_viewed at most once per post per app session. */
export function trackVideoView(postId: string, props: AnalyticsProps = {}): void {
  if (viewedPostIds.has(postId)) {
    return;
  }

  viewedPostIds.add(postId);
  track("post_viewed", { post_id: postId, ...props });
}
