import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FormScrollView } from "@/components/ui/form-scroll-view";
import { ScreenHeader } from "@/components/ui/screen-header";
import { PasswordInput } from "@/components/ui/password-input";
import {
  BrandColors,
  Colors,
  ControlSize,
  MAX_FONT_SCALE,
  Radius,
  Space,
  Typography,
} from "@/constants/theme";
import { createPasswordRecovery } from "@/lib/auth";
import { requestErrorKey } from "@/lib/auth-errors";

const MIN_PASSWORD_LENGTH = 12;
const OTP_LENGTH = 8;
const RESEND_COOLDOWN_SECONDS = 60;

type RecoveryStep = "email" | "code" | "password" | "success";

type RecoveryAttempt = ReturnType<typeof createPasswordRecovery>;

type RecoveryInputProps = TextInputProps & {
  label: string;
};

/**
 * Close an isolated recovery session without exposing
 * sensitive authentication information.
 */
async function closeRecoveryAttempt(attempt: RecoveryAttempt): Promise<boolean> {
  try {
    const { error } = await attempt.close();

    return !error;
  } catch {
    return false;
  }
}

/**
 * Shared input for the password recovery form.
 */
function RecoveryInput({ label, secureTextEntry, ...props }: RecoveryInputProps) {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>

      {secureTextEntry ? (
        <PasswordInput {...props} accessibilityLabel={label} />
      ) : (
        <TextInput
          {...props}
          accessibilityLabel={label}
          placeholderTextColor={colors.placeholder}
          style={[
            styles.input,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />
      )}
    </View>
  );
}

export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  const [step, setStep] = useState<RecoveryStep>("email");

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const attemptRef = useRef<RecoveryAttempt | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  /**
   * Release the temporary recovery attempt when the screen
   * is removed, including unexpected navigation.
   */
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (!busyRef.current) {
        const attempt = attemptRef.current;
        attemptRef.current = null;

        if (attempt) {
          void closeRecoveryAttempt(attempt);
        }
      }
    };
  }, []);

  /**
   * Prevent Android hardware back navigation
   * while a recovery request is running.
   */
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => busyRef.current);

    return () => subscription.remove();
  }, []);

  /**
   * Keep the resend cooldown synchronized with wall-clock time.
   */
  useEffect(() => {
    if (!resendAt || step !== "code") {
      return;
    }

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));

      setSecondsLeft(remaining);

      if (remaining === 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [resendAt, step]);

  function clearError(): void {
    setErrorMessage(null);
  }

  function startResendCooldown(): void {
    setResendAt(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);

    setSecondsLeft(RESEND_COOLDOWN_SECONDS);
  }

  /**
   * Prevent duplicate requests and safely release
   * abandoned recovery attempts.
   */
  async function runOperation(operation: () => Promise<void>): Promise<void> {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setIsSubmitting(true);
    clearError();

    try {
      await operation();
    } catch {
      if (mountedRef.current) {
        setErrorMessage(t("common.errors.generic"));
      }
    } finally {
      busyRef.current = false;

      if (mountedRef.current) {
        setIsSubmitting(false);
      } else {
        const attempt = attemptRef.current;
        attemptRef.current = null;

        if (attempt) {
          void closeRecoveryAttempt(attempt);
        }
      }
    }
  }

  /**
   * Request a recovery code without revealing
   * whether an account exists.
   */
  async function handleRequestCode(): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      setErrorMessage(t("auth.errors.email"));
      return;
    }

    await runOperation(async () => {
      const previousAttempt = attemptRef.current;

      if (previousAttempt) {
        const closed = await closeRecoveryAttempt(previousAttempt);

        if (!closed) {
          setErrorMessage(t("auth.reset.errors.restart"));
          return;
        }

        attemptRef.current = null;
      }

      const attempt = createPasswordRecovery(normalizedEmail);

      attemptRef.current = attempt;

      const { error } = await attempt.requestCode();

      if (!mountedRef.current) {
        return;
      }

      const requestError = requestErrorKey(error);

      if (requestError) {
        setErrorMessage(t(requestError));
        return;
      }

      setEmail(normalizedEmail);
      setCode("");
      startResendCooldown();
      setStep("code");
    });
  }

  /**
   * Resend a code using the same recovery attempt.
   *
   * Preserve the entered code regardless of account-specific
   * request outcomes to avoid exposing account information.
   */
  async function handleResendCode(): Promise<void> {
    if (step !== "code" || Date.now() < resendAt || !attemptRef.current) {
      return;
    }

    await runOperation(async () => {
      const attempt = attemptRef.current;

      if (!attempt) {
        return;
      }

      const { error } = await attempt.requestCode();

      if (!mountedRef.current) {
        return;
      }

      startResendCooldown();

      const requestError = requestErrorKey(error);

      if (requestError) {
        setErrorMessage(t(requestError));
        return;
      }
    });
  }

  /**
   * Verify the OTP before allowing a password update.
   *
   * Distinguish connectivity failures, rate limits and
   * invalid or expired verification codes.
   */
  async function handleVerifyCode(): Promise<void> {
    const normalizedCode = code.trim();

    if (normalizedCode.length !== OTP_LENGTH || !/^\d+$/.test(normalizedCode)) {
      setErrorMessage(t("auth.reset.errors.codeIncomplete"));
      return;
    }

    await runOperation(async () => {
      const attempt = attemptRef.current;

      if (!attempt) {
        setErrorMessage(t("auth.reset.errors.attemptEnded"));
        return;
      }

      const { error } = await attempt.verifyCode(normalizedCode);

      if (!mountedRef.current) {
        return;
      }

      if (error) {
        if (error.status === 429 || error.code === "over_request_rate_limit") {
          setErrorMessage(t("auth.reset.errors.tooManyCodes"));
          return;
        }

        const requestError = requestErrorKey(error);

        if (requestError) {
          setErrorMessage(t(requestError));
          return;
        }

        if (error.code === "otp_expired") {
          setErrorMessage(t("auth.reset.errors.codeExpired"));
          return;
        }

        // Do not assume that an unidentified error means
        // the code is invalid or that the connection has failed.
        setErrorMessage(t("auth.reset.errors.codeFailed"));
        return;
      }

      setCode("");
      setStep("password");
    });
  }

  /**
   * Update the password using only the verified
   * temporary recovery session.
   */
  async function handleUpdatePassword(): Promise<void> {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(t("auth.errors.passwordLength"));
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage(t("auth.reset.errors.mismatch"));
      return;
    }

    await runOperation(async () => {
      const attempt = attemptRef.current;

      if (!attempt) {
        setErrorMessage(t("auth.reset.errors.sessionEnded"));
        return;
      }

      const { error } = await attempt.updatePassword({
        password,
      });

      if (!mountedRef.current) {
        return;
      }

      if (error) {
        if (error.code === "same_password") {
          setErrorMessage(t("auth.reset.errors.samePassword"));
          return;
        }

        if (error.code === "weak_password") {
          setErrorMessage(t("auth.reset.errors.weakPassword"));
          return;
        }

        setErrorMessage(t(requestErrorKey(error) ?? "auth.reset.errors.updateFailed"));

        return;
      }

      // Clear sensitive values immediately.
      setPassword("");
      setConfirmPassword("");
      setCode("");
      setEmail("");

      setStep("success");

      const closed = await closeRecoveryAttempt(attempt);

      if (closed) {
        attemptRef.current = null;
      } else if (mountedRef.current) {
        setErrorMessage(t("auth.reset.errors.closeAfterUpdate"));
      }
    });
  }

  /**
   * Cancel recovery or return to sign in after success.
   */
  async function handleExit(): Promise<void> {
    await runOperation(async () => {
      const attempt = attemptRef.current;

      if (attempt) {
        const closed = await closeRecoveryAttempt(attempt);

        if (!closed) {
          setErrorMessage(t("auth.reset.errors.closeFailed"));
          return;
        }

        attemptRef.current = null;
      }

      if (!mountedRef.current) {
        return;
      }

      setEmail("");
      setCode("");
      setPassword("");
      setConfirmPassword("");

      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/auth/sign-in");
      }
    });
  }

  function handleSubmit(): void {
    switch (step) {
      case "email":
        void handleRequestCode();
        break;

      case "code":
        void handleVerifyCode();
        break;

      case "password":
        void handleUpdatePassword();
        break;

      case "success":
        void handleExit();
        break;
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          headerShown: false,
          gestureEnabled: false,
        }}
      />

      <ScreenHeader onBack={step === "success" ? undefined : () => void handleExit()} />

      <FormScrollView contentContainerStyle={styles.content}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={styles.brand}
          accessibilityRole="header"
        >
          <Text style={{ color: colors.text }}>W</Text>

          <Text
            style={{
              color: BrandColors.accent.primary,
            }}
          >
            WOAH
          </Text>
        </Text>

        <View style={styles.section}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.heading, { color: colors.text }]}
          >
            {t(`auth.reset.${step}.title`)}
          </Text>

          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {t(`auth.reset.${step}.description`)}
          </Text>

          {step === "email" && (
            <RecoveryInput
              label={t("auth.email")}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                clearError();
              }}
              placeholder={t("auth.emailPlaceholder")}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="done"
              editable={!isSubmitting}
              onSubmitEditing={handleSubmit}
            />
          )}

          {step === "code" && (
            <>
              <Text style={[styles.emailHint, { color: colors.text }]}>{email}</Text>

              <RecoveryInput
                label={t("auth.code")}
                value={code}
                onChangeText={(value) => {
                  setCode(value.replace(/\D/g, "").slice(0, OTP_LENGTH));
                  clearError();
                }}
                placeholder={t("auth.reset.codePlaceholder")}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                autoCorrect={false}
                maxLength={OTP_LENGTH}
                editable={!isSubmitting}
              />
            </>
          )}

          {step === "password" && (
            <>
              <RecoveryInput
                label={t("auth.reset.newPassword")}
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  clearError();
                }}
                placeholder={t("auth.newPasswordPlaceholder")}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                editable={!isSubmitting}
              />

              <RecoveryInput
                label={t("auth.reset.confirmPassword")}
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  clearError();
                }}
                placeholder={t("auth.reset.confirmPlaceholder")}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                editable={!isSubmitting}
                onSubmitEditing={handleSubmit}
              />
            </>
          )}

          {errorMessage && (
            <Text
              accessibilityRole="alert"
              style={[
                styles.error,
                {
                  color: colorScheme === "dark" ? "#FF8A80" : "#C62828",
                },
              ]}
            >
              {errorMessage}
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`auth.reset.${step}.button`)}
            accessibilityState={{
              disabled: isSubmitting,
              busy: isSubmitting,
            }}
            disabled={isSubmitting}
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.button,
              (pressed || isSubmitting) && styles.buttonInactive,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={BrandColors.text.primary} />
            ) : (
              <Text style={styles.buttonText}>{t(`auth.reset.${step}.button`)}</Text>
            )}
          </Pressable>

          {step === "code" && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                disabled: isSubmitting || secondsLeft > 0,
              }}
              disabled={isSubmitting || secondsLeft > 0}
              onPress={() => {
                void handleResendCode();
              }}
              style={({ pressed }) => [styles.resendButton, pressed && styles.buttonInactive]}
            >
              <Text
                style={[
                  styles.resendText,
                  {
                    color: secondsLeft > 0 ? colors.textSecondary : colors.accentText,
                  },
                ]}
              >
                {secondsLeft > 0
                  ? t("auth.resendCodeIn", { seconds: secondsLeft })
                  : t("auth.resendCode")}
              </Text>
            </Pressable>
          )}
        </View>
      </FormScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  safeArea: {
    flex: 1,
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: Space[6],
    paddingTop: Space[4],
    paddingBottom: Space[12],
    gap: Space[8],
  },

  brand: {
    ...Typography.display,
    alignSelf: "flex-start",
  },

  section: {
    gap: Space[4],
  },

  heading: {
    ...Typography.h1,
  },

  description: {
    ...Typography.body,
  },

  field: {
    gap: Space[2],
  },

  label: {
    ...Typography.bodySmall,
  },

  emailHint: {
    ...Typography.bodySmall,
  },

  input: {
    ...Typography.body,
    // With a fixed line height the typed text sits lower than the placeholder.
    lineHeight: undefined,
    minHeight: ControlSize.minTouchTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
  },

  error: {
    ...Typography.bodySmall,
  },

  button: {
    minHeight: 52,
    marginTop: Space[2],
    paddingHorizontal: Space[4],
    borderRadius: Radius.md,
    backgroundColor: BrandColors.accent.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  buttonInactive: {
    opacity: 0.7,
  },

  buttonText: {
    ...Typography.button,
    color: BrandColors.text.primary,
  },

  resendButton: {
    minHeight: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  resendText: {
    ...Typography.bodySmall,
    textAlign: "center",
  },
});
