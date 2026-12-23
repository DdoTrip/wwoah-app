import { useKeepAwake } from "expo-keep-awake";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OriginalLook } from "@/components/recreate/original-look";
import { BrandColors, FontFamily, Radius, Space, Typography } from "@/constants/theme";
import { type ThemeColors, useThemedStyles } from "@/hooks/use-themed-styles";
import type { RecipeDetail } from "@/lib/recipe";

const STEP_FADE_MS = 150;
// Finishing cannot be undone, and its button takes the place of "Next step":
// a double tap on the step before must not finish the look.
const FINISH_GUARD_MS = 600;

type StepViewProps = {
  recipe: RecipeDetail;
  /** Current step, starting at 1. */
  step: number;
  /** Short progress note, e.g. "Progress saved". */
  status: string;
  /** A problem the viewer should know about; announced by screen readers. */
  alert?: string | null;
  onStepChange: (step: number) => void;
  /** Main action on the last step. */
  finishLabel: string;
  isFinishing?: boolean;
  onFinish: () => void;
};

/** One step at a time: progress, original look, instruction, products. */
export function StepView({
  recipe,
  step,
  status,
  alert = null,
  onStepChange,
  finishLabel,
  isFinishing = false,
  onFinish,
}: StepViewProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const total = recipe.steps.length;
  const current = recipe.steps[step - 1];
  const products = recipe.products.filter((product) => product.stepPosition === current.position);
  const isFirst = step === 1;
  const isLast = step === total;
  const announcedStep = useRef(step);
  const stepChangedAt = useRef(0);

  // Hands are busy while following a look: keep the screen on.
  useKeepAwake();

  useEffect(() => {
    if (announcedStep.current !== step) {
      announcedStep.current = step;
      stepChangedAt.current = Date.now();
      AccessibilityInfo.announceForAccessibility(t("recreate.stepOf", { step, total }));
    }
  }, [step, total, t]);

  const handleFinish = () => {
    if (Date.now() - stepChangedAt.current >= FINISH_GUARD_MS) {
      onFinish();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.progress}>
        <View style={styles.progressText}>
          <Text style={styles.stepCount} accessibilityRole="header">
            {t("recreate.stepOf", { step, total })}
          </Text>
          <Text style={styles.status}>{status}</Text>
        </View>
        <View
          style={styles.segments}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t("recreate.progress")}
          // iOS reads numbers as a percentage of the last step: 200% on the second one.
          accessibilityValue={{ text: t("recreate.stepOf", { step, total }) }}
        >
          {recipe.steps.map((item, index) => (
            <View key={item.id} style={[styles.segment, index < step && styles.segmentDone]} />
          ))}
        </View>
      </View>

      {/* Keyed by step: every step starts at the top with a short fade. */}
      <ScrollView key={step} style={styles.container} contentContainerStyle={styles.content}>
        <OriginalLook recipe={recipe} canWatch />

        <Animated.View entering={FadeIn.duration(STEP_FADE_MS)} style={styles.step}>
          {current.title && <Text style={styles.title}>{current.title}</Text>}
          <Text style={styles.instruction}>{current.instruction}</Text>

          {products.length > 0 && (
            <View style={styles.products}>
              <Text style={styles.status}>
                {t("recreate.products", { count: products.length })}
              </Text>
              {products.map((product) => (
                <Text key={product.id} style={styles.product}>
                  {[product.brand, product.name, product.shade].filter(Boolean).join(" · ")}
                </Text>
              ))}
            </View>
          )}

          <Text style={styles.note}>{t("recreate.note")}</Text>
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space[3] }]}>
        {alert && (
          <Text style={styles.alert} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {alert}
          </Text>
        )}

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("recreate.previousLabel")}
            accessibilityState={{ disabled: isFirst || isFinishing }}
            disabled={isFirst || isFinishing}
            onPress={() => onStepChange(step - 1)}
            style={({ pressed }) => [
              styles.button,
              styles.previous,
              isFirst && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.buttonLabel}>{t("recreate.previous")}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isLast ? finishLabel : t("recreate.next")}
            accessibilityState={{ disabled: isFinishing, busy: isFinishing }}
            disabled={isFinishing}
            onPress={isLast ? handleFinish : () => onStepChange(step + 1)}
            style={({ pressed }) => [
              styles.button,
              styles.main,
              isLast ? styles.finish : styles.next,
              pressed && styles.pressed,
            ]}
          >
            {isFinishing ? (
              <ActivityIndicator color={BrandColors.text.primary} />
            ) : (
              <Text style={[styles.buttonLabel, isLast ? styles.finishLabel : styles.nextLabel]}>
                {isLast ? finishLabel : t("recreate.next")}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },

    progress: {
      gap: Space[2],
      paddingHorizontal: Space[4],
      paddingBottom: Space[4],
    },

    progressText: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      gap: Space[2],
    },

    stepCount: {
      ...Typography.h3,
      color: colors.text,
    },

    status: {
      ...Typography.meta,
      color: colors.textSecondary,
    },

    segments: {
      flexDirection: "row",
      gap: Space[1],
    },

    segment: {
      flex: 1,
      height: 6,
      borderRadius: Radius.full,
      backgroundColor: colors.border,
    },

    segmentDone: {
      backgroundColor: BrandColors.accent.primary,
    },

    content: {
      paddingHorizontal: Space[4],
      paddingBottom: Space[6],
    },

    step: {
      gap: Space[3],
      paddingTop: Space[6],
    },

    title: {
      ...Typography.h1,
      color: colors.text,
    },

    instruction: {
      color: colors.text,
      fontFamily: FontFamily.body,
      fontSize: 18,
      lineHeight: 28,
    },

    products: {
      gap: Space[1],
      marginTop: Space[2],
      padding: Space[3],
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: Radius.md,
    },

    product: {
      color: colors.text,
      fontFamily: FontFamily.meta,
      fontSize: 14,
      lineHeight: 20,
    },

    note: {
      ...Typography.caption,
      marginTop: Space[2],
      color: colors.textSecondary,
    },

    footer: {
      gap: Space[2],
      paddingHorizontal: Space[4],
      paddingTop: Space[3],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },

    alert: {
      ...Typography.caption,
      color: colors.text,
      textAlign: "center",
    },

    actions: {
      flexDirection: "row",
      gap: Space[2],
    },

    button: {
      minHeight: 52,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: Space[5],
      borderRadius: Radius.full,
    },

    previous: {
      borderWidth: 1.5,
      borderColor: colors.text,
    },

    main: {
      flex: 1,
    },

    next: {
      backgroundColor: colors.text,
    },

    finish: {
      backgroundColor: BrandColors.accent.primary,
    },

    buttonLabel: {
      ...Typography.button,
      color: colors.text,
    },

    finishLabel: {
      color: BrandColors.text.primary,
    },

    nextLabel: {
      color: colors.background,
    },

    disabled: {
      opacity: 0.4,
    },

    pressed: {
      opacity: 0.7,
    },
  });
