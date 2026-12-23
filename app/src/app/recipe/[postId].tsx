import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthGateSheet } from "@/components/auth-gate-sheet";
import { RecreateCta } from "@/components/feed/recreate-cta";
import { LookResults } from "@/components/recipe/look-results";
import { LookVideoModal } from "@/components/recreate/look-video-modal";
import { Button } from "@/components/ui/button";
import {
  BrandColors,
  ControlSize,
  FontFamily,
  MAX_FONT_SCALE,
  Radius,
  Space,
  Typography,
} from "@/constants/theme";
import { type ThemeColors, useColors, useThemedStyles } from "@/hooks/use-themed-styles";
import { track } from "@/lib/analytics";
import { difficultyLabel, lookTitle } from "@/lib/format";
import { classifyRequestFailure, type RequestFailure } from "@/lib/network";
import { openProfile } from "@/lib/open-content";
import { setPendingSocialAction } from "@/lib/pending-social-action";
import { fetchRecipe, type RecipeDetail } from "@/lib/recipe";
import { setAttempts, useRecreateAttempt } from "@/lib/recreate-store";
import { fetchAttempt, recreateState, startAttempt } from "@/lib/recreations";
import { resultHref } from "@/lib/results";
import { useAuth } from "@/providers/auth-context";

type LoadState =
  | { postId: string; status: "loading" }
  | { postId: string; status: "error" }
  | { postId: string; status: "ready"; recipe: RecipeDetail | null };

export default function RecipeScreen() {
  const { t } = useTranslation();
  const isFocused = useIsFocused();
  const styles = useThemedStyles(createStyles);
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const viewerId = user?.id ?? null;
  // resume: set by the feed to go straight to an attempt in progress.
  const { postId = "", resume } = useLocalSearchParams<{ postId: string; resume?: string }>();

  const [state, setState] = useState<LoadState>({ postId, status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [isGateVisible, setIsGateVisible] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isWatching, setIsWatching] = useState(false);
  const [startFailure, setStartFailure] = useState<RequestFailure | null>(null);
  const recreateAttempt = useRecreateAttempt(viewerId, postId) ?? null;
  const ctaState = recreateState(recreateAttempt);
  const hasResumed = useRef(false);

  const openRecreate = useCallback(() => {
    router.push({ pathname: "/recreate/[postId]", params: { postId } });
  }, [router, postId]);

  useEffect(() => {
    if (resume && !hasResumed.current) {
      hasResumed.current = true;

      track("recreate_resumed", { post_id: postId, source: "feed" });
      openRecreate();
    }
  }, [resume, postId, openRecreate]);

  // If this fails the button still works: starting returns the saved attempt.
  useEffect(() => {
    if (!viewerId) {
      return;
    }

    let isActive = true;

    fetchAttempt(viewerId, postId).then(
      (loaded) => isActive && setAttempts(viewerId, [[postId, loaded]]),
      () => undefined,
    );

    return () => {
      isActive = false;
    };
  }, [viewerId, postId]);

  useEffect(() => {
    let isActive = true;

    fetchRecipe(postId).then(
      (recipe) => isActive && setState({ postId, status: "ready", recipe }),
      () => isActive && setState({ postId, status: "error" }),
    );

    return () => {
      isActive = false;
    };
  }, [postId, attempt]);

  const current: LoadState = state.postId === postId ? state : { postId, status: "loading" };

  const close = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const retry = () => {
    setState({ postId, status: "loading" });
    setAttempt((value) => value + 1);
  };

  const handleRecreate = async () => {
    if (isStarting) {
      return;
    }

    const result = resultHref(postId, ctaState, recreateAttempt?.resultPostId ?? null);

    if (result) {
      router.push(result);
      return;
    }

    track("recreate_click", { post_id: postId, source: "recipe" });

    if (!viewerId) {
      setIsGateVisible(true);
      return;
    }

    if (recreateAttempt) {
      track("recreate_resumed", { post_id: postId, source: "recipe" });
      openRecreate();
      return;
    }

    setIsStarting(true);
    setStartFailure(null);

    try {
      const started = await startAttempt(viewerId, postId);

      setAttempts(viewerId, [[postId, started.attempt]]);

      if (started.isNew) {
        track("recreate_started", { post_id: postId });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      }

      openRecreate();
    } catch (error) {
      setStartFailure(classifyRequestFailure(error));
    } finally {
      setIsStarting(false);
    }
  };

  const renderContent = () => {
    if (current.status === "loading") {
      return (
        <View
          style={styles.center}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t("recipe.loading")}
        >
          <ActivityIndicator size="large" color={BrandColors.accent.primary} />
        </View>
      );
    }

    if (current.status === "error") {
      return (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>{t("recipe.loadFailed")}</Text>
          <Text style={styles.stateMessage}>{t("common.errors.connection")}</Text>
          <View style={styles.stateAction}>
            <Button label={t("common.tryAgain")} onPress={retry} />
          </View>
        </View>
      );
    }

    if (!current.recipe) {
      return (
        <View style={styles.center}>
          <Text style={styles.stateTitle}>{t("recipe.unavailable")}</Text>
          <Text style={styles.stateMessage}>{t("recipe.unavailableMessage")}</Text>
          <View style={styles.stateAction}>
            <Button label={t("recipe.backToVideo")} variant="outline" onPress={close} />
          </View>
        </View>
      );
    }

    const { recipe } = current;
    const difficulty = difficultyLabel(t, recipe.difficulty);

    return (
      <>
        <View style={styles.scroll} collapsable={false}>
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <View style={styles.reference}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("recreate.original.watchLabel")}
                onPress={() => setIsWatching(true)}
                style={({ pressed }) => [styles.poster, pressed && styles.pressed]}
              >
                {recipe.posterUrl && (
                  <Image
                    source={{ uri: recipe.posterUrl }}
                    contentFit="cover"
                    style={StyleSheet.absoluteFill}
                    accessible={false}
                  />
                )}
                <View style={styles.play}>
                  <Ionicons name="play" size={14} color={BrandColors.text.inverse} />
                </View>
              </Pressable>

              <View style={styles.referenceText}>
                <Text style={styles.lookTitle} numberOfLines={3}>
                  {lookTitle(t, recipe.caption)}
                </Text>
                {recipe.creatorUsername && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`@${recipe.creatorUsername}`}
                    accessibilityHint={t("common.hints.opensProfile")}
                    hitSlop={14}
                    onPress={() => {
                      if (recipe.creatorId) {
                        openProfile(router, recipe.creatorId, { overTabs: true });
                      }
                    }}
                    style={({ pressed }) => [styles.bylineButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.byline}>
                      {t("recipe.by")}{" "}
                      <Text style={styles.bylineHandle}>@{recipe.creatorUsername}</Text>
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            <View style={styles.stats}>
              <Stat
                label={t("recipe.time")}
                value={recipe.minutes ? t("common.minutes", { value: recipe.minutes }) : "—"}
              />
              <Stat label={t("recipe.difficulty")} value={difficulty ?? "—"} />
              <Stat label={t("recipe.steps")} value={String(recipe.steps.length)} />
            </View>

            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t("recipe.steps")}
            </Text>

            {recipe.steps.map((step, index) => (
              <View key={step.id} style={styles.step}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.stepBody}>
                  {step.title && <Text style={styles.stepTitle}>{step.title}</Text>}
                  <Text style={styles.stepInstruction}>{step.instruction}</Text>
                </View>
              </View>
            ))}

            {recipe.products.length > 0 && (
              <>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  {t("recipe.products")}
                </Text>

                {recipe.products.map((product) => {
                  const details = [
                    product.shade,
                    product.stepPosition
                      ? t("recipe.stepNumber", { number: product.stepPosition })
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <View
                      key={product.id}
                      style={styles.product}
                      accessible
                      accessibilityLabel={[product.brand, product.name, details]
                        .filter(Boolean)
                        .join(", ")}
                    >
                      <Text style={styles.stepTitle}>{product.brand}</Text>
                      <Text style={styles.stepInstruction}>{product.name}</Text>
                      {details.length > 0 && <Text style={styles.productMeta}>{details}</Text>}
                    </View>
                  );
                })}
              </>
            )}

            <LookResults postId={postId} viewerId={viewerId} />
          </ScrollView>
        </View>

        {isWatching && (
          <LookVideoModal
            videoPath={recipe.videoPath}
            title={lookTitle(t, recipe.caption)}
            onClose={() => setIsWatching(false)}
          />
        )}

        <View style={[styles.footer, { paddingBottom: insets.bottom + Space[3] }]}>
          <Text style={styles.footerNote}>{t("recipe.guide")}</Text>

          {startFailure && (
            <Text
              style={styles.startFailure}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {startFailure === "offline" ? t("recipe.startOffline") : t("recipe.startFailed")}
            </Text>
          )}

          <RecreateCta
            state={ctaState}
            label={ctaState === "not_started" ? t("recipe.start") : undefined}
            progress={
              recreateAttempt && ctaState === "in_progress"
                ? {
                    step: Math.min(recreateAttempt.currentStep, recipe.steps.length),
                    total: recipe.steps.length,
                  }
                : undefined
            }
            surface="page"
            isBusy={isStarting}
            onPress={() => void handleRecreate()}
          />
        </View>
      </>
    );
  };

  return (
    <View style={styles.container}>
      {/* The status bar sits on the dimmed video above the sheet. */}
      {isFocused && <StatusBar style="light" />}

      {/* On iOS the sheet resizes a ScrollView it finds next to unflattened
          siblings, and drops it over the header after a full-screen modal.
          collapsable={false} here and around the ScrollView prevents it. */}
      <View style={styles.header} collapsable={false}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          {t("recipe.title")}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("recipe.close")}
          onPress={close}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </Pressable>
      </View>

      {renderContent()}

      <AuthGateSheet
        visible={isGateVisible}
        onClose={() => setIsGateVisible(false)}
        onBeforeSignIn={() => {
          setPendingSocialAction({ kind: "recreate", postId });
          // Signing in closes every modal. The video underneath, or Home,
          // opens this Recipe again.
          close();
        }}
      />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.statLabel}>
        {label}
      </Text>
      <Text
        style={styles.statValue}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {value}
      </Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    scroll: {
      flex: 1,
    },

    header: {
      height: 56,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: Space[2],
    },

    headerTitle: {
      color: colors.text,
      fontFamily: FontFamily.display,
      fontSize: 15,
      lineHeight: 20,
      letterSpacing: 1.2,
    },

    close: {
      position: "absolute",
      right: Space[2],
      width: ControlSize.minTouchTarget,
      height: ControlSize.minTouchTarget,
      alignItems: "center",
      justifyContent: "center",
    },

    pressed: {
      opacity: 0.7,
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

    scrollContent: {
      paddingHorizontal: Space[5],
      paddingTop: Space[2],
      paddingBottom: Space[8],
    },

    reference: {
      flexDirection: "row",
      alignItems: "center",
      gap: Space[4],
    },

    poster: {
      width: 64,
      height: 84,
      overflow: "hidden",
      borderRadius: Radius.md,
      backgroundColor: colors.backgroundElement,
    },

    play: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(11, 11, 11, 0.25)",
    },

    bylineButton: {
      alignSelf: "flex-start",
    },

    bylineHandle: {
      textDecorationLine: "underline",
    },

    referenceText: {
      flex: 1,
      gap: Space[1],
    },

    lookTitle: {
      ...Typography.h3,
      color: colors.text,
    },

    byline: {
      ...Typography.meta,
      color: colors.textSecondary,
    },

    stats: {
      flexDirection: "row",
      gap: Space[2],
      marginTop: Space[6],
    },

    stat: {
      flex: 1,
      paddingVertical: Space[3],
      paddingHorizontal: Space[3],
      borderRadius: Radius.md,
      backgroundColor: colors.backgroundElement,
    },

    statLabel: {
      ...Typography.meta,
      color: colors.textSecondary,
    },

    statValue: {
      marginTop: Space[1],
      color: colors.text,
      fontFamily: FontFamily.heading,
      fontSize: 16,
      lineHeight: 22,
    },

    sectionTitle: {
      ...Typography.h3,
      marginTop: Space[8],
      marginBottom: Space[2],
      color: colors.text,
    },

    step: {
      flexDirection: "row",
      gap: Space[3],
      paddingVertical: Space[3],
    },

    stepNumber: {
      width: 28,
      height: 28,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: Radius.full,
      backgroundColor: BrandColors.accent.subtle,
    },

    stepNumberText: {
      color: BrandColors.text.primary,
      fontFamily: FontFamily.heading,
      fontSize: 13,
      lineHeight: 18,
    },

    stepBody: {
      flex: 1,
      gap: 2,
    },

    stepTitle: {
      color: colors.text,
      fontFamily: FontFamily.heading,
      fontSize: 15,
      lineHeight: 22,
    },

    stepInstruction: {
      ...Typography.bodySmall,
      color: colors.textSecondary,
    },

    product: {
      gap: 2,
      paddingVertical: Space[3],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },

    productMeta: {
      ...Typography.caption,
      color: colors.textSecondary,
    },

    footer: {
      gap: Space[2],
      paddingHorizontal: Space[5],
      paddingTop: Space[3],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },

    footerNote: {
      ...Typography.caption,
      color: colors.textSecondary,
      textAlign: "center",
    },

    startFailure: {
      ...Typography.caption,
      color: colors.text,
      textAlign: "center",
      fontFamily: FontFamily.meta,
    },
  });
