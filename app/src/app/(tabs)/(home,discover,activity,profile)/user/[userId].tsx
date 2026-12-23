import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthGateSheet } from "@/components/auth-gate-sheet";
import { ProfileView } from "@/components/profile/profile-view";
import { SafetySheet } from "@/components/safety/safety-sheet";
import { ScreenHeader } from "@/components/ui/screen-header";
import { useProfile } from "@/hooks/use-profile";
import { track } from "@/lib/analytics";
import { setPendingSocialAction, takePendingSocialAction } from "@/lib/pending-social-action";
import { useIsBlocked } from "@/lib/removed-content";
import type { SafetyTarget } from "@/lib/safety";
import { useAuth } from "@/providers/auth-context";

/** Anyone's public profile, opened from a video, a comment, Discover or Activity. */
export default function UserRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  const { userId = "" } = useLocalSearchParams<{ userId: string }>();
  const { user } = useAuth();
  const viewerId = user?.id ?? null;
  const state = useProfile(userId, viewerId);
  const { profile } = state;
  const username = profile?.username;
  const isBlocked = useIsBlocked(viewerId)(userId);
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  // A guest wants to report or block: kept while the AuthGate is open.
  const [guestTarget, setGuestTarget] = useState<SafetyTarget | null>(null);

  useEffect(() => {
    track("creator_profile_viewed", { creator_id: userId });
  }, [userId]);

  // Back from sign-in: reopen what the guest asked for.
  useFocusEffect(
    useCallback(() => {
      const pending = viewerId ? takePendingSocialAction(["safety"]) : null;

      if (pending?.kind === "safety") {
        setSafetyTarget(pending.target);
      }
    }, [viewerId]),
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader
        title={username ? `@${username}` : ""}
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        action={
          profile && userId !== viewerId && !isBlocked
            ? {
                icon: "ellipsis-horizontal",
                label: t("common.more"),
                onPress: () =>
                  setSafetyTarget({
                    type: "profile",
                    id: userId,
                    userId,
                    username: profile.username,
                  }),
              }
            : undefined
        }
      />
      <ProfileView profileId={userId} viewerId={viewerId} state={state} />

      <SafetySheet
        target={safetyTarget}
        viewerId={viewerId}
        source="profile"
        onClose={() => setSafetyTarget(null)}
        onRequireAuth={setGuestTarget}
      />
      <AuthGateSheet
        visible={guestTarget !== null}
        onClose={() => setGuestTarget(null)}
        onBeforeSignIn={() => {
          if (guestTarget) {
            setPendingSocialAction({ kind: "safety", target: guestTarget });
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
