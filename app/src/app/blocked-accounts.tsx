import { useRouter } from "expo-router";
import type { TFunction } from "i18next";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ListError, ListMessage } from "@/components/look-grid";
import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { ScreenHeader } from "@/components/ui/screen-header";
import { UserAvatar } from "@/components/user-avatar";
import { BrandColors, FontFamily, Space } from "@/constants/theme";
import { track } from "@/lib/analytics";
import { classifyRequestFailure, type RequestFailure } from "@/lib/network";
import { type BlockedProfile, fetchBlockedProfiles, unblockProfile } from "@/lib/safety";
import { useAuth } from "@/providers/auth-context";

type ListState =
  | { status: "loading" }
  | { status: "error"; failure: RequestFailure }
  | { status: "ready"; profiles: BlockedProfile[] };

/** Who the viewer has blocked, with a way to undo it. Opened from Settings. */
export default function BlockedAccountsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const viewerId = user?.id ?? null;
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!viewerId) {
      return;
    }

    let isActive = true;

    fetchBlockedProfiles().then(
      (profiles) => isActive && setState({ status: "ready", profiles }),
      (error: unknown) =>
        isActive && setState({ status: "error", failure: classifyRequestFailure(error) }),
    );

    return () => {
      isActive = false;
    };
  }, [viewerId, attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  const handleUnblock = async (profile: BlockedProfile) => {
    if (!viewerId) {
      return;
    }

    setBusyId(profile.id);

    try {
      await unblockProfile(viewerId, profile.id);
      track("user_unblocked");
      setState((latest) =>
        latest.status === "ready"
          ? { ...latest, profiles: latest.profiles.filter(({ id }) => id !== profile.id) }
          : latest,
      );
    } catch (error) {
      Alert.alert(
        t("settings.blocked.unblockFailed"),
        classifyRequestFailure(error) === "offline"
          ? t("common.errors.offline")
          : t("common.tryAgainSoon"),
      );
    } finally {
      setBusyId(null);
    }
  };

  const confirmUnblock = (profile: BlockedProfile) => {
    Alert.alert(
      t("settings.blocked.unblockTitle", { handle: handleOf(t, profile) }),
      t("settings.blocked.unblockMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("settings.blocked.unblock"), onPress: () => void handleUnblock(profile) },
      ],
    );
  };

  const renderBody = () => {
    if (state.status === "loading") {
      return (
        <View style={styles.center}>
          <ActivityIndicator
            color={BrandColors.accent.primary}
            accessibilityLabel={t("settings.blocked.loading")}
          />
        </View>
      );
    }

    if (state.status === "error") {
      return <ListError failure={state.failure} onRetry={retry} />;
    }

    return (
      <FlatList
        data={state.profiles}
        keyExtractor={(profile) => profile.id}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <UserAvatar uri={item.avatarUrl} size={44} accessibilityLabel="" />
            <View style={styles.names}>
              <ThemedText type="body" numberOfLines={1} style={styles.handle}>
                {handleOf(t, item)}
              </ThemedText>
              {item.displayName && (
                <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1}>
                  {item.displayName}
                </ThemedText>
              )}
            </View>
            <Button
              label={t("settings.blocked.unblock")}
              variant="outline"
              isBusy={busyId === item.id}
              disabled={busyId !== null}
              accessibilityHint={t("settings.blocked.unblockHint", { handle: handleOf(t, item) })}
              onPress={() => confirmUnblock(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          <ListMessage
            icon="ban-outline"
            title={t("settings.blocked.empty")}
            message={t("settings.blocked.emptyMessage")}
          />
        }
      />
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader
        title={t("settings.blockedAccounts")}
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/settings"))}
      />
      {renderBody()}
    </SafeAreaView>
  );
}

function handleOf(t: TFunction, { username, displayName }: BlockedProfile): string {
  return username ? `@${username}` : (displayName ?? t("common.member"));
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  row: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: Space[3],
    paddingHorizontal: Space[4],
    paddingVertical: Space[2],
  },

  names: {
    flex: 1,
  },

  handle: {
    fontFamily: FontFamily.meta,
  },
});
