import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { IntroStep } from "@/components/onboarding/intro-step";
import { PreferencesStep } from "@/components/onboarding/preferences-step";
import { ProfilePrompt } from "@/components/onboarding/profile-prompt";
import { Button } from "@/components/ui/button";
import { Colors, Radius, Space, Typography } from "@/constants/theme";
import { completeOnboarding, getOnboardingState, ONBOARDING_INTERESTS } from "@/lib/onboarding";
import { track } from "@/lib/analytics";
import { leaveAuth, parseReturnTo } from "@/lib/return-to";
import { AuthContext } from "@/providers/auth-context";

type IntroStepNumber = 1 | 2 | 3;
type OnboardingStep = IntroStepNumber | 4 | 5;

type LoadStatus = {
  status: "loading" | "ready" | "error";
  userId: string | null;
};

const INTRO_STEPS = { 1: "discover", 2: "recreate", 3: "result" } as const;

const ALLOWED_INTERESTS: ReadonlySet<string> = new Set(ONBOARDING_INTERESTS);

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const auth = useContext(AuthContext);

  const { returnTo: returnToParam } = useLocalSearchParams<{ returnTo?: string }>();
  const returnTo = parseReturnTo(returnToParam);

  const userId = auth?.user?.id ?? null;
  const isAuthLoading = auth?.isLoading ?? true;

  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);

  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);

  const [savedInterests, setSavedInterests] = useState<string[]>([]);

  const [loadStatus, setLoadStatus] = useState<LoadStatus>({
    status: "loading",
    userId: null,
  });

  const [loadAttempt, setLoadAttempt] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);

  useEffect(() => {
    let isActive = true;

    if (isAuthLoading) {
      return () => {
        isActive = false;
      };
    }

    setLoadStatus({
      status: "loading",
      userId,
    });

    // Never reuse preferences from another account.
    setSelectedInterests([]);
    setSavedInterests([]);

    if (!userId) {
      setLoadStatus({
        status: "ready",
        userId: null,
      });

      return () => {
        isActive = false;
      };
    }

    async function loadOnboarding(): Promise<void> {
      try {
        const state = await getOnboardingState();

        if (!isActive) {
          return;
        }

        if (state.isComplete) {
          leaveAuth(router, returnTo);
          return;
        }

        const hasUnsupportedInterests = state.interests.some(
          (interest) => !ALLOWED_INTERESTS.has(interest),
        );

        if (hasUnsupportedInterests) {
          throw new Error("Saved preferences contain unsupported interests.");
        }

        setSelectedInterests([...state.interests]);
        setSavedInterests([...state.interests]);

        setLoadStatus({
          status: "ready",
          userId,
        });
      } catch (error: unknown) {
        if (!isActive) {
          return;
        }

        console.error("Failed to load WWOAH onboarding:", error);

        setLoadStatus({
          status: "error",
          userId,
        });
      }
    }

    void loadOnboarding();

    return () => {
      isActive = false;
    };
  }, [userId, isAuthLoading, loadAttempt, router, returnTo]);

  const isReady = !isAuthLoading && loadStatus.status === "ready" && loadStatus.userId === userId;

  const hasUnsavedChanges =
    selectedInterests.length !== savedInterests.length ||
    selectedInterests.some((interest) => !savedInterests.includes(interest));

  function handleExit(): void {
    if (isSavingRef.current) {
      return;
    }

    if (hasUnsavedChanges) {
      Alert.alert(t("onboarding.leaveTitle"), t("onboarding.leaveMessage"), [
        {
          text: t("common.keepEditing"),
          style: "cancel",
        },
        {
          text: t("onboarding.leave"),
          style: "destructive",
          onPress: () => {
            leaveAuth(router, returnTo);
          },
        },
      ]);

      return;
    }

    leaveAuth(router, returnTo);
  }

  function handleContinue(): void {
    if (!isReady || isSavingRef.current) {
      return;
    }

    setCurrentStep((previousStep) => {
      switch (previousStep) {
        case 1:
          return 2;
        case 2:
          return 3;
        case 3:
          return 4;
        case 4:
          return 5;
        default:
          return previousStep;
      }
    });
  }

  function handleBack(): void {
    if (!isReady || isSavingRef.current) {
      return;
    }

    setCurrentStep((previousStep) => {
      switch (previousStep) {
        case 5:
          return 4;
        case 4:
          return 3;
        case 3:
          return 2;
        case 2:
          return 1;
        default:
          return previousStep;
      }
    });
  }

  function handleToggleInterest(interestId: string): void {
    if (!isReady || isSavingRef.current || !ALLOWED_INTERESTS.has(interestId)) {
      return;
    }

    setSelectedInterests((previousInterests) => {
      if (previousInterests.includes(interestId)) {
        return previousInterests.filter((id) => id !== interestId);
      }

      return [...previousInterests, interestId];
    });
  }

  async function handleFinishOnboarding(next: "edit-profile" | "later"): Promise<void> {
    if (!isReady || isSavingRef.current) {
      return;
    }

    if (!auth?.user || loadStatus.userId !== auth.user.id) {
      Alert.alert(t("onboarding.signInTitle"), t("onboarding.signInMessage"));
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);

    try {
      // Save preferences using the existing
      // authenticated Supabase RPC.
      await completeOnboarding(selectedInterests);
      track("onboarding_completed", { interest_count: selectedInterests.length, next });

      // Navigate only after a successful save.
      if (next === "edit-profile") {
        router.replace({
          pathname: "/profile/edit",
          params: { from: "onboarding", returnTo },
        });
      } else {
        leaveAuth(router, returnTo);
      }
    } catch (error: unknown) {
      console.error("Failed to complete WWOAH onboarding:", error);

      Alert.alert(t("onboarding.saveFailedTitle"), t("onboarding.saveFailedMessage"));
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  }

  const isCurrentSession = !isAuthLoading && loadStatus.userId === userId;

  if (!isCurrentSession || loadStatus.status === "loading") {
    return (
      <SafeAreaView style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator
          size="large"
          color={colors.accent}
          accessibilityLabel={t("onboarding.loading")}
        />
      </SafeAreaView>
    );
  }

  const closeButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("onboarding.exit")}
      accessibilityHint={t("onboarding.exitHint")}
      disabled={isSaving}
      hitSlop={8}
      onPress={handleExit}
      style={({ pressed }) => [
        styles.closeButton,
        pressed && styles.buttonPressed,
        isSaving && styles.buttonDisabled,
      ]}
    >
      <Ionicons name="close" size={26} color={colors.text} />
    </Pressable>
  );

  if (loadStatus.status === "error") {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
        edges={["top", "bottom"]}
      >
        <View style={styles.header}>{closeButton}</View>

        <View style={styles.centered}>
          <View style={styles.errorContent}>
            <Text style={[styles.errorTitle, { color: colors.text }]}>
              {t("onboarding.loadFailedTitle")}
            </Text>

            <Text style={[styles.errorDescription, { color: colors.textSecondary }]}>
              {t("onboarding.loadFailedMessage")}
            </Text>

            <Button
              label={t("common.tryAgain")}
              onPress={() => setLoadAttempt((previous) => previous + 1)}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.header}>
        {currentStep > 1 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("onboarding.previous")}
            accessibilityHint={t("onboarding.previousHint")}
            disabled={isSaving}
            hitSlop={8}
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backArrowButton,
              pressed && styles.buttonPressed,
              isSaving && styles.buttonDisabled,
            ]}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
        )}

        {closeButton}
      </View>

      <View style={styles.stepContainer}>
        {currentStep === 1 || currentStep === 2 || currentStep === 3 ? (
          <IntroStep
            step={currentStep}
            title={t(`onboarding.${INTRO_STEPS[currentStep]}.title`)}
            description={t(`onboarding.${INTRO_STEPS[currentStep]}.description`)}
            onContinue={handleContinue}
          />
        ) : currentStep === 4 ? (
          <PreferencesStep
            selectedInterests={selectedInterests}
            onToggleInterest={handleToggleInterest}
            onContinue={handleContinue}
          />
        ) : (
          <ProfilePrompt
            isBusy={isSaving}
            onEditProfile={() => {
              void handleFinishOnboarding("edit-profile");
            }}
            onSkip={() => {
              void handleFinishOnboarding("later");
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },

  stepContainer: {
    flex: 1,
  },

  header: {
    minHeight: 52,
    paddingHorizontal: Space[4],
    paddingTop: Space[2],
    alignItems: "flex-end",
    justifyContent: "center",
  },

  backArrowButton: {
    position: "absolute",
    left: Space[4],
    top: Space[2],
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.md,
  },

  closeButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.md,
  },

  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[6],
  },

  errorContent: {
    width: "100%",
    alignItems: "center",
    gap: Space[4],
  },

  errorTitle: {
    ...Typography.h2,
    textAlign: "center",
  },

  errorDescription: {
    ...Typography.body,
    textAlign: "center",
  },

  buttonPressed: {
    opacity: 0.7,
  },

  buttonDisabled: {
    opacity: 0.5,
  },
});
