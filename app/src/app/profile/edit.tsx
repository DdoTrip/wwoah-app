import * as ImagePicker from "expo-image-picker";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { FormScrollView } from "@/components/ui/form-scroll-view";
import { ScreenHeader } from "@/components/ui/screen-header";
import { UserAvatar } from "@/components/user-avatar";
import { Colors, ControlSize, Radius, Space, Typography } from "@/constants/theme";
import { getAvatarUrl, removeAvatar, uploadAvatar } from "@/lib/avatar";
import {
  getProfile,
  normalizeProfileInput,
  PROFILE_LIMITS,
  type ProfileFieldErrors,
  type ProfileInput,
  updateProfile,
  validateProfileInput,
} from "@/lib/profile";
import { leaveAuth } from "@/lib/return-to";
import { useAuth } from "@/providers/auth-context";

const EMPTY_INPUT: ProfileInput = { username: "", displayName: "", bio: "" };

type LoadStatus = "loading" | "ready" | "error";

type ProfileFieldProps = TextInputProps & {
  label: string;
  error: string | undefined;
  hint?: string;
};

function ProfileField({ label, error, hint, style, ...props }: ProfileFieldProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const colors = isDark ? Colors.dark : Colors.light;
  const errorColor = isDark ? "#FF8A80" : "#C62828";

  return (
    <View style={styles.field}>
      <ThemedText type="bodySmall">{label}</ThemedText>

      <TextInput
        {...props}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={colors.placeholder}
        style={[
          styles.input,
          {
            backgroundColor: colors.backgroundElement,
            borderColor: error ? errorColor : colors.border,
            color: colors.text,
          },
          style,
        ]}
      />

      {error ? (
        <Text accessibilityRole="alert" style={[styles.helper, { color: errorColor }]}>
          {error}
        </Text>
      ) : (
        hint && <Text style={[styles.helper, { color: colors.textSecondary }]}>{hint}</Text>
      )}
    </View>
  );
}

export default function EditProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();
  const userId = user?.id ?? null;

  // Present only when the screen was opened from onboarding.
  const { from, returnTo } = useLocalSearchParams<{ from?: string; returnTo?: string }>();

  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const colors = isDark ? Colors.dark : Colors.light;

  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [initial, setInitial] = useState<ProfileInput>(EMPTY_INPUT);
  const [input, setInput] = useState<ProfileInput>(EMPTY_INPUT);
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busyWith, setBusyWith] = useState<"profile" | "avatar" | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let isActive = true;

    getProfile(userId).then(
      (profile) => {
        if (!isActive) {
          return;
        }

        const loaded: ProfileInput = {
          username: profile.username ?? "",
          displayName: profile.displayName ?? "",
          bio: profile.bio ?? "",
        };

        setInitial(loaded);
        setInput(loaded);
        setAvatarPath(profile.avatarPath);
        setLoadStatus("ready");
      },
      () => {
        if (isActive) {
          setLoadStatus("error");
        }
      },
    );

    return () => {
      isActive = false;
    };
  }, [userId, loadAttempt]);

  const normalized = normalizeProfileInput(input);
  const hasChanges =
    normalized.username !== initial.username ||
    normalized.displayName !== initial.displayName ||
    normalized.bio !== initial.bio;

  function setField(field: keyof ProfileInput, value: string): void {
    setInput((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setMessage(null);
  }

  function leave(): void {
    if (from === "onboarding") {
      leaveAuth(router, returnTo);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/profile");
    }
  }

  function handleCancel(): void {
    if (busyRef.current) {
      return;
    }

    if (!hasChanges) {
      leave();
      return;
    }

    Alert.alert(t("profile.edit.discardTitle"), t("profile.edit.discardMessage"), [
      { text: t("common.keepEditing"), style: "cancel" },
      { text: t("common.discard"), style: "destructive", onPress: leave },
    ]);
  }

  // Android's back button: same question as Cancel when there are changes.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!hasChanges && !busyRef.current) {
        return false;
      }

      handleCancel();
      return true;
    });

    return () => subscription.remove();
  });

  /** Runs one operation at a time and reports unexpected failures. */
  async function run(operation: "profile" | "avatar", task: () => Promise<void>): Promise<void> {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusyWith(operation);
    setMessage(null);

    try {
      await task();
    } catch {
      setMessage(
        operation === "avatar"
          ? t("profile.edit.errors.photoFailed")
          : t("profile.edit.errors.saveFailed"),
      );
    } finally {
      busyRef.current = false;
      setBusyWith(null);
    }
  }

  async function handleSave(): Promise<void> {
    if (!userId) {
      return;
    }

    const errors = validateProfileInput(input);

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    await run("profile", async () => {
      const result = await updateProfile(userId, input);

      switch (result.status) {
        case "saved":
          leave();
          break;
        case "username_taken":
          setFieldErrors({ username: t("profile.edit.errors.usernameTaken") });
          break;
        case "invalid":
          setMessage(t("profile.edit.errors.invalid"));
          break;
        case "text_refused":
          setMessage(t("rules.refused"));
          break;
      }
    });
  }

  async function handlePickAvatar(): Promise<void> {
    if (!userId) {
      return;
    }

    await run("avatar", async () => {
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        // Reading the file by URI fails on Android for some cache paths.
        base64: true,
      });

      if (selection.canceled) {
        return;
      }

      const { base64 } = selection.assets[0];

      if (!base64) {
        throw new Error("The selected photo could not be read.");
      }

      const result = await uploadAvatar(userId, base64, avatarPath);

      switch (result.status) {
        case "saved":
          setAvatarPath(result.avatarPath);
          break;
        case "unsupported":
          setMessage(t("profile.edit.errors.photoFormat"));
          break;
        case "too_large":
          setMessage(t("profile.edit.errors.photoSize"));
          break;
      }
    });
  }

  async function handleRemoveAvatar(): Promise<void> {
    if (!userId || !avatarPath) {
      return;
    }

    await run("avatar", async () => {
      await removeAvatar(userId, avatarPath);
      setAvatarPath(null);
    });
  }

  function renderContent() {
    if (!isAuthLoading && !userId) {
      return (
        <View style={styles.status}>
          <ThemedText type="h3">{t("profile.edit.signIn")}</ThemedText>
          <Button label={t("common.signIn")} onPress={() => router.replace("/auth/sign-in")} />
        </View>
      );
    }

    if (loadStatus === "error") {
      return (
        <View style={styles.status}>
          <ThemedText type="h3">{t("profile.edit.loadFailed")}</ThemedText>
          <ThemedText type="body" style={styles.centeredText}>
            {t("common.errors.connection")}
          </ThemedText>
          <Button
            label={t("common.tryAgain")}
            variant="outline"
            onPress={() => {
              setLoadStatus("loading");
              setLoadAttempt((previous) => previous + 1);
            }}
          />
        </View>
      );
    }

    if (loadStatus === "loading") {
      return (
        <View style={styles.status}>
          <ActivityIndicator
            size="large"
            color={colors.accent}
            accessibilityLabel={t("profile.loading")}
          />
        </View>
      );
    }

    const isBusy = busyWith !== null;

    return (
      <>
        <View style={styles.avatarSection}>
          <UserAvatar
            uri={getAvatarUrl(avatarPath)}
            size={96}
            accessibilityLabel={t("profile.edit.photo")}
          />

          <View style={styles.avatarActions}>
            <Button
              label={avatarPath ? t("profile.edit.changePhoto") : t("profile.edit.addPhoto")}
              variant="outline"
              disabled={isBusy}
              isBusy={busyWith === "avatar"}
              onPress={() => {
                void handlePickAvatar();
              }}
            />

            {avatarPath && (
              <Button
                label={t("common.remove")}
                variant="ghost"
                disabled={isBusy}
                onPress={() => {
                  void handleRemoveAvatar();
                }}
              />
            )}
          </View>
        </View>

        <ProfileField
          label={t("profile.edit.username")}
          value={input.username}
          onChangeText={(value) => setField("username", value)}
          error={fieldErrors.username}
          hint={t("profile.edit.usernameHint")}
          maxLength={PROFILE_LIMITS.usernameMax}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          editable={!isBusy}
        />

        <ProfileField
          label={t("profile.edit.name")}
          value={input.displayName}
          onChangeText={(value) => setField("displayName", value)}
          error={fieldErrors.displayName}
          autoComplete="name"
          editable={!isBusy}
        />

        <ProfileField
          label={t("profile.edit.bio")}
          value={input.bio}
          onChangeText={(value) => setField("bio", value)}
          error={fieldErrors.bio}
          hint={`${[...input.bio].length}/${PROFILE_LIMITS.bio}`}
          multiline
          style={styles.bioInput}
          editable={!isBusy}
        />

        {message && (
          <Text
            accessibilityRole="alert"
            style={[styles.helper, { color: isDark ? "#FF8A80" : "#C62828" }]}
          >
            {message}
          </Text>
        )}

        <View style={styles.actions}>
          <Button
            label={t("profile.edit.save")}
            disabled={isBusy || !hasChanges}
            isBusy={busyWith === "profile"}
            onPress={() => {
              void handleSave();
            }}
          />
          <Button
            label={from === "onboarding" ? t("profile.edit.later") : t("common.cancel")}
            variant="ghost"
            disabled={isBusy}
            onPress={handleCancel}
          />
        </View>
      </>
    );
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ gestureEnabled: !hasChanges && busyWith === null }} />

      {/* After signing up there is nothing to go back to: only Save or Do it later. */}
      <ScreenHeader
        title={t("profile.edit.title")}
        onBack={from === "onboarding" ? undefined : handleCancel}
      />

      <FormScrollView contentContainerStyle={styles.content}>{renderContent()}</FormScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  content: {
    flexGrow: 1,
    gap: Space[6],
    paddingHorizontal: Space[4],
    paddingTop: Space[4],
    paddingBottom: Space[8],
  },

  status: {
    flex: 1,
    justifyContent: "center",
    gap: Space[4],
  },

  centeredText: {
    textAlign: "center",
  },

  avatarSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: Space[4],
  },

  avatarActions: {
    flex: 1,
    gap: Space[2],
  },

  field: {
    gap: Space[2],
  },

  input: {
    ...Typography.body,
    // Multiline text inputs clip ascenders with a fixed line height.
    lineHeight: undefined,
    minHeight: ControlSize.minTouchTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
  },

  bioInput: {
    minHeight: 96,
    textAlignVertical: "top",
  },

  helper: {
    ...Typography.caption,
  },

  actions: {
    marginTop: "auto",
    gap: Space[2],
  },
});
