import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RecreateDone } from "@/components/recreate/recreate-done";
import { StepView } from "@/components/recreate/step-view";
import { Button } from "@/components/ui/button";
import { BrandColors, ControlSize, Space, Typography } from "@/constants/theme";
import { type ThemeColors, useColors, useThemedStyles } from "@/hooks/use-themed-styles";
import { useRecreateProgress } from "@/hooks/use-recreate-progress";
import { fetchRecipe, type RecipeDetail } from "@/lib/recipe";
import { setAttempts, useRecreateAttempt } from "@/lib/recreate-store";
import { fetchAttempt, recreateState, type RecreateAttempt } from "@/lib/recreations";
import { resultHref } from "@/lib/results";
import { useAuth } from "@/providers/auth-context";

type LoadState =
  | { key: string; status: "loading" }
  | { key: string; status: "error" }
  // The Recipe is gone, or this viewer never started: the Recipe explains it.
  | { key: string; status: "unavailable" }
  | { key: string; status: "ready"; recipe: RecipeDetail; initial: RecreateAttempt };

/**
 * Recreate Mode: full screen, one step at a time, no tabs. Attempts are
 * started from the Recipe, never here. Back returns to the Recipe.
 */
export default function RecreateScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isLoading: isAuthLoading } = useAuth();
  const { postId = "" } = useLocalSearchParams<{ postId: string }>();

  const viewerId = user?.id ?? null;
  const key = `${viewerId}:${postId}`;
  const [state, setState] = useState<LoadState>({ key, status: "loading" });
  const [loadCount, setLoadCount] = useState(0);
  const [isReviewing, setIsReviewing] = useState(false);
  const attempt = useRecreateAttempt(viewerId, postId);

  useEffect(() => {
    if (isAuthLoading || !viewerId) {
      return;
    }

    let isActive = true;

    Promise.all([fetchRecipe(postId), fetchAttempt(viewerId, postId)]).then(
      ([recipe, initial]) => {
        if (!isActive) {
          return;
        }

        setAttempts(viewerId, [[postId, initial]]);

        if (!recipe || recipe.steps.length === 0 || !initial) {
          setState({ key, status: "unavailable" });
          return;
        }

        setState({ key, status: "ready", recipe, initial });
      },
      () => isActive && setState({ key, status: "error" }),
    );

    return () => {
      isActive = false;
    };
  }, [isAuthLoading, viewerId, postId, key, loadCount]);

  const backToRecipe = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({ pathname: "/recipe/[postId]", params: { postId } });
    }
  };

  /** Closes Recreate and the Recipe: back to the video it came from. */
  const closeAll = () => {
    if (router.canDismiss()) {
      router.dismissAll();
    } else {
      router.replace("/");
    }
  };

  const openResult = (latest: RecreateAttempt) => {
    const href = resultHref(postId, recreateState(latest), latest.resultPostId);

    if (href) {
      router.push(href);
    }
  };

  const current: LoadState = state.key === key ? state : { key, status: "loading" };
  const isSignedOut = !isAuthLoading && !viewerId;

  const renderBody = () => {
    if (isSignedOut || current.status === "unavailable") {
      return (
        <Message
          title={t("recreate.startFromRecipe.title")}
          message={t("recreate.startFromRecipe.message")}
          actionLabel={t("recreate.startFromRecipe.action")}
          onAction={() => router.dismissTo({ pathname: "/recipe/[postId]", params: { postId } })}
        />
      );
    }

    if (current.status === "loading" || !viewerId) {
      return (
        <View style={styles.center}>
          <ActivityIndicator
            size="large"
            color={BrandColors.accent.primary}
            accessibilityLabel={t("recreate.loading")}
          />
        </View>
      );
    }

    if (current.status === "error") {
      return (
        <Message
          title={t("recreate.loadFailed")}
          message={t("recreate.loadFailedMessage")}
          actionLabel={t("common.tryAgain")}
          onAction={() => {
            setState({ key, status: "loading" });
            setLoadCount((value) => value + 1);
          }}
        />
      );
    }

    const { recipe, initial } = current;
    const latest = attempt ?? initial;

    if (latest.isCompleted) {
      return isReviewing ? (
        <ReviewSteps recipe={recipe} onDone={() => setIsReviewing(false)} />
      ) : (
        <RecreateDone
          recipe={recipe}
          hasResult={latest.resultPostId !== null}
          onResult={() => openResult(latest)}
          onReview={() => setIsReviewing(true)}
          onClose={closeAll}
        />
      );
    }

    return (
      <ActiveSteps
        key={key}
        viewerId={viewerId}
        postId={postId}
        recipe={recipe}
        initial={initial}
      />
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("recreate.backToRecipe")}
          onPress={backToRecipe}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} accessibilityRole="header">
          {t("recreate.title")}
        </Text>
      </View>

      {renderBody()}
    </View>
  );
}

function ActiveSteps({
  viewerId,
  postId,
  recipe,
  initial,
}: {
  viewerId: string;
  postId: string;
  recipe: RecipeDetail;
  initial: RecreateAttempt;
}) {
  const { t } = useTranslation();
  const { step, saveStatus, goTo, finish, isFinishing, finishFailure } = useRecreateProgress({
    viewerId,
    postId,
    stepCount: recipe.steps.length,
    initial,
  });

  const alert = finishFailure
    ? finishFailure === "offline"
      ? t("recreate.finishOffline")
      : t("recreate.finishFailed")
    : saveStatus === "unsaved"
      ? t("recreate.savedOnPhone")
      : null;

  return (
    <StepView
      recipe={recipe}
      step={step}
      status={t(`recreate.saveStatus.${saveStatus}`)}
      alert={alert}
      onStepChange={goTo}
      finishLabel={t("recreate.finish")}
      isFinishing={isFinishing}
      onFinish={() => void finish()}
    />
  );
}

/** Read-only walk through the steps of a completed attempt. */
function ReviewSteps({ recipe, onDone }: { recipe: RecipeDetail; onDone: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);

  return (
    <StepView
      recipe={recipe}
      step={step}
      status={t("recreate.completed")}
      onStepChange={setStep}
      finishLabel={t("common.done")}
      onFinish={onDone}
    />
  );
}

function Message({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.center}>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateMessage}>{message}</Text>
      <View style={styles.stateAction}>
        <Button label={actionLabel} onPress={onAction} />
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    header: {
      height: 52,
      alignItems: "center",
      justifyContent: "center",
    },

    headerTitle: {
      ...Typography.button,
      color: colors.text,
    },

    back: {
      position: "absolute",
      left: Space[2],
      width: ControlSize.minTouchTarget,
      height: ControlSize.minTouchTarget,
      alignItems: "center",
      justifyContent: "center",
    },

    pressed: {
      opacity: 0.6,
    },

    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: Space[6],
    },

    stateTitle: {
      ...Typography.h3,
      color: colors.text,
      textAlign: "center",
    },

    stateMessage: {
      ...Typography.bodySmall,
      marginTop: Space[2],
      color: colors.textSecondary,
      textAlign: "center",
    },

    stateAction: {
      alignSelf: "stretch",
      marginTop: Space[6],
    },
  });
