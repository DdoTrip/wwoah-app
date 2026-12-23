import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { ControlSize, FontFamily, Radius, Space, Typography } from "@/constants/theme";
import { type ThemeColors, useColors, useThemedStyles } from "@/hooks/use-themed-styles";
import { track } from "@/lib/analytics";
import {
  blockProfile,
  classifySafetyFailure,
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_REASONS,
  type ReportReason,
  reportContent,
  type SafetyFailure,
  type SafetyTarget,
} from "@/lib/safety";

type Step = "menu" | "reasons" | "details" | "reported" | "blocked";

/** The menu is short: more of what is behind stays visible. */
const HEIGHT_RATIOS: Record<Step, number> = {
  menu: 0.3,
  reasons: 0.75,
  details: 0.5,
  reported: 0.42,
  blocked: 0.38,
};

type SafetySheetProps = {
  /** What the viewer wants to report, or whose account to block. Null hides it. */
  target: SafetyTarget | null;
  viewerId: string | null;
  /** Where it was opened, for analytics. */
  source: string;
  onClose: () => void;
  /** A guest chose an option. The sheet is gone, so the AuthGate can open. */
  onRequireAuth: (target: SafetyTarget) => void;
  onBlocked?: (userId: string) => void;
};

/**
 * Report or block, for videos, comments and profiles. Nothing is confirmed
 * until the server has it, and the other person is never told.
 */
export function SafetySheet({
  target,
  viewerId,
  source,
  onClose,
  onRequireAuth,
  onBlocked,
}: SafetySheetProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const colors = useColors();

  // Keeps its content while it slides out.
  const [shown, setShown] = useState(target);
  const [step, setStep] = useState<Step>("menu");
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<SafetyFailure | null>(null);
  const guestTarget = useRef<SafetyTarget | null>(null);
  // An answer that arrives after closing must not touch the next opening.
  const visit = useRef(0);

  if (target && target !== shown) {
    setShown(target);
    setStep("menu");
    setReason(null);
    setDetails("");
    setIsBusy(false);
    setFailure(null);
  }

  useEffect(() => {
    visit.current += 1;
  }, [target]);

  if (!shown) {
    return null;
  }

  const { type } = shown;
  const handle = shown.username ? `@${shown.username}` : null;
  const blockLabel = handle ? t("safety.blockHandle", { handle }) : t("safety.blockUnknown");

  const goTo = (next: Step) => {
    setFailure(null);
    setStep(next);
  };

  /** Runs `action` for members; a guest is sent to sign in. */
  const asMember = (action: () => void) => {
    if (viewerId) {
      action();
    } else {
      guestTarget.current = shown;
      onClose();
    }
  };

  const run = async (request: () => Promise<void>, next: Step, onDone: () => void) => {
    const current = visit.current;
    setIsBusy(true);
    setFailure(null);

    try {
      await request();
      onDone();

      if (visit.current === current) {
        setStep(next);
      }
    } catch (error) {
      if (visit.current === current) {
        setFailure(classifySafetyFailure(error));
      }
    } finally {
      if (visit.current === current) {
        setIsBusy(false);
      }
    }
  };

  const sendReport = () => {
    if (!reason) {
      return;
    }

    void run(
      () => reportContent(shown, reason, details),
      "reported",
      () => track("content_reported", { target_type: shown.type, reason, source }),
    );
  };

  const confirmBlock = () => {
    if (!viewerId) {
      return;
    }

    Alert.alert(
      handle ? t("safety.blockTitle", { handle }) : t("safety.blockTitleUnknown"),
      t("safety.blockMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("safety.block"),
          style: "destructive",
          onPress: () =>
            void run(
              () => blockProfile(viewerId, shown.userId),
              "blocked",
              () => {
                track("user_blocked", { source });
                onBlocked?.(shown.userId);
              },
            ),
        },
      ],
    );
  };

  const titles: Record<Step, string> = {
    menu: (type === "profile" && handle) || t(`safety.menuTitle.${type}`),
    reasons: t(`safety.report.${type}`),
    details: t(`safety.report.${type}`),
    reported: t("safety.reportSent"),
    blocked: t("safety.blocked"),
  };
  const previous: Partial<Record<Step, Step>> = { reasons: "menu", details: "reasons" };
  const back = previous[step];

  const error = failure && (
    <ThemedText
      type="bodySmall"
      lightColor="#C62828"
      darkColor="#FF8A80"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={step === "menu" && styles.menuError}
    >
      {t(`safety.errors.${failure}`)}
    </ThemedText>
  );

  const renderStep = (): ReactNode => {
    switch (step) {
      case "menu":
        return (
          <>
            <Row
              icon="flag-outline"
              label={t(`safety.report.${type}`)}
              disabled={isBusy}
              onPress={() => asMember(() => goTo("reasons"))}
            />
            <Row
              icon="ban-outline"
              label={blockLabel}
              disabled={isBusy}
              onPress={() => asMember(confirmBlock)}
            />
            {error}
          </>
        );

      case "reasons":
        return (
          <>
            <Text style={styles.question}>{t(`safety.question.${type}`)}</Text>
            {REPORT_REASONS.map((key) => (
              <Row
                key={key}
                label={t(`safety.reasons.${key}`)}
                onPress={() => {
                  setReason(key);
                  goTo("details");
                }}
              />
            ))}
          </>
        );

      case "details":
        return (
          <View style={styles.form}>
            <Text style={styles.reason}>{reason && t(`safety.reasons.${reason}`)}</Text>
            <TextInput
              value={details}
              onChangeText={setDetails}
              placeholder={t("safety.details")}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={t("safety.detailsLabel")}
              maxLength={REPORT_DETAILS_MAX_LENGTH}
              multiline
              editable={!isBusy}
              style={styles.input}
            />
            {error}
            <Button label={t("safety.send")} isBusy={isBusy} onPress={sendReport} />
          </View>
        );

      case "reported":
        return (
          <View style={styles.form}>
            <Text accessibilityRole="alert" style={styles.message}>
              {t("safety.thanks")}
            </Text>
            <Button label={t("common.done")} onPress={onClose} />
            <Button label={blockLabel} variant="outline" isBusy={isBusy} onPress={confirmBlock} />
            {error}
          </View>
        );

      case "blocked":
        return (
          <View style={styles.form}>
            <Text accessibilityRole="alert" style={styles.message}>
              {handle ? t("safety.blockedMessage", { handle }) : t("safety.blockedMessageUnknown")}
            </Text>
            <Button label={t("common.done")} onPress={onClose} />
          </View>
        );
    }
  };

  return (
    <BottomSheet
      visible={target !== null}
      onClose={onClose}
      onClosed={() => {
        const pending = guestTarget.current;
        guestTarget.current = null;

        if (pending) {
          onRequireAuth(pending);
        }
      }}
      heightRatio={HEIGHT_RATIOS[step]}
      closeLabel={t("common.close")}
      header={
        <View style={styles.header}>
          {back && (
            <IconButton
              icon="chevron-back"
              label={t("common.back")}
              disabled={isBusy}
              onPress={() => goTo(back)}
              style={styles.back}
            />
          )}
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {titles[step]}
          </Text>
          <IconButton
            icon="close"
            label={t("common.close")}
            onPress={onClose}
            style={styles.close}
          />
        </View>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {renderStep()}
      </ScrollView>
    </BottomSheet>
  );
}

type IconName = ComponentProps<typeof Ionicons>["name"];

function IconButton({
  icon,
  label,
  disabled = false,
  onPress,
  style,
}: {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
  style: object;
}) {
  const styles = useThemedStyles(createStyles);
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, style, (pressed || disabled) && styles.pressed]}
    >
      <Ionicons name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}

/** With an icon it does something; without one it leads to the next step. */
function Row({
  icon,
  label,
  disabled = false,
  onPress,
}: {
  icon?: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, (pressed || disabled) && styles.pressed]}
    >
      {icon && <Ionicons name={icon} size={22} color={colors.text} />}
      <Text style={styles.rowLabel}>{label}</Text>
      {!icon && <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: {
      height: 52,
      justifyContent: "center",
      paddingHorizontal: ControlSize.minTouchTarget + Space[2],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },

    title: {
      color: colors.text,
      fontFamily: FontFamily.heading,
      fontSize: 16,
      lineHeight: 22,
      textAlign: "center",
    },

    iconButton: {
      position: "absolute",
      width: ControlSize.minTouchTarget,
      height: ControlSize.minTouchTarget,
      alignItems: "center",
      justifyContent: "center",
    },

    back: {
      left: Space[2],
    },

    close: {
      right: Space[2],
    },

    content: {
      paddingVertical: Space[2],
    },

    row: {
      minHeight: 52,
      flexDirection: "row",
      alignItems: "center",
      gap: Space[3],
      paddingHorizontal: Space[4],
      paddingVertical: Space[2],
    },

    rowLabel: {
      ...Typography.body,
      flex: 1,
      color: colors.text,
    },

    question: {
      ...Typography.bodySmall,
      paddingHorizontal: Space[4],
      paddingVertical: Space[2],
      color: colors.textSecondary,
    },

    form: {
      gap: Space[4],
      paddingHorizontal: Space[4],
      paddingVertical: Space[2],
    },

    reason: {
      ...Typography.body,
      color: colors.text,
      fontFamily: FontFamily.meta,
    },

    input: {
      minHeight: 96,
      maxHeight: 140,
      padding: Space[4],
      borderRadius: Radius.lg,
      backgroundColor: colors.backgroundElement,
      color: colors.text,
      fontFamily: FontFamily.body,
      fontSize: 15,
      lineHeight: 20,
      textAlignVertical: "top",
    },

    message: {
      ...Typography.body,
      color: colors.text,
    },

    menuError: {
      paddingHorizontal: Space[4],
      paddingVertical: Space[2],
    },

    pressed: {
      opacity: 0.6,
    },
  });
