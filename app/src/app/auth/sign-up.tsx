import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { CheckboxRow } from "@/components/ui/checkbox-row";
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
import { MIN_AGE } from "@/content/community-rules";
import { track } from "@/lib/analytics";
import { currentLanguage } from "@/i18n/language";
import { resendSignUpOtp, signUpWithEmail, verifySignUpOtp } from "@/lib/auth";
import { requestErrorKey } from "@/lib/auth-errors";
import { parseReturnTo } from "@/lib/return-to";
import { acceptRules } from "@/lib/rules";
import { ARE_LEGAL_PAGES_AVAILABLE, openLegalPage } from "@/lib/support";

type SignUpStep = "details" | "verification";

const OTP_LENGTH = 8;
const RESEND_COOLDOWN_SECONDS = 60;

type ReadLinkProps = {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
};

function ReadLink({ label, accessibilityLabel, onPress }: ReadLinkProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.disabledButton]}
    >
      <ThemedText type="bodySmall" themeColor="accentText" style={styles.linkText}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export default function SignUpScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  // confirmEmail: sign-in found an account that never confirmed its email and
  // has just sent it another code.
  const { returnTo: returnToParam, confirmEmail } = useLocalSearchParams<{
    returnTo?: string;
    confirmEmail?: string;
  }>();
  const returnTo = parseReturnTo(returnToParam);

  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  const errorColor = colorScheme === "dark" ? "#FF8A80" : "#C62828";

  const [step, setStep] = useState<SignUpStep>(confirmEmail ? "verification" : "details");
  const [email, setEmail] = useState(confirmEmail ?? "");
  const [password, setPassword] = useState("");
  const [isOldEnough, setIsOldEnough] = useState(false);
  const [acceptsRules, setAcceptsRules] = useState(false);
  const [token, setToken] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  useEffect(() => {
    track("signup_started");
  }, []);

  // Keep the cooldown synchronized with wall-clock time.
  useEffect(() => {
    if (!resendAt) {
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
  }, [resendAt]);

  function startResendCooldown(): void {
    setResendAt(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
    setSecondsLeft(RESEND_COOLDOWN_SECONDS);
  }

  function clearError(): void {
    if (errorMessage) {
      setErrorMessage(null);
    }
  }

  function handleBack(): void {
    if (isSubmitting) {
      return;
    }

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/profile");
    }
  }

  function openInitialOnboarding(viewerId: string): void {
    track("signup_completed");

    // Saved now because it needs the new session. If it fails, publishing
    // asks again: it must not keep anyone out of their new account.
    acceptRules(viewerId).catch((error: unknown) => {
      console.warn("WWOAH rules acceptance not saved:", error);
    });

    // The onboarding is presented after initial
    // account registration and email verification.
    //
    // Users may exit using the X without signing out.
    // Returning users are not forced to repeat it.
    router.replace({ pathname: "/onboarding", params: { returnTo } });
  }

  async function handleSignUp(): Promise<void> {
    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      setErrorMessage(t("auth.errors.email"));
      return;
    }

    if (password.length < 12) {
      setErrorMessage(t("auth.errors.passwordLength"));
      return;
    }

    if (!isOldEnough) {
      setErrorMessage(t("auth.signUp.ageRequired", { age: MIN_AGE }));
      return;
    }

    if (!acceptsRules) {
      setErrorMessage(t("auth.signUp.tickBoth"));
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await signUpWithEmail({
        email: normalizedEmail,
        password,
        language: currentLanguage(),
      });

      if (error) {
        setErrorMessage(t(requestErrorKey(error) ?? "auth.signUp.failed"));
        return;
      }

      setEmail(normalizedEmail);

      // Do not retain the password in component state
      // after the registration request succeeds.
      setPassword("");

      // Supabase may return an authenticated session
      // immediately, depending on Auth configuration.
      if (data.session) {
        setToken("");
        openInitialOnboarding(data.session.user.id);
        return;
      }

      // Otherwise the user must verify their email.
      startResendCooldown();
      setStep("verification");
    } catch (error: unknown) {
      console.error("WWOAH registration failed:", error);

      setErrorMessage(t("common.errors.generic"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendCode(): Promise<void> {
    if (isSubmitting || Date.now() < resendAt) {
      return;
    }

    setErrorMessage(null);
    setNoticeMessage(null);
    setIsSubmitting(true);

    try {
      const { error } = await resendSignUpOtp(email);

      const requestError = requestErrorKey(error);

      // No request reached the server, so allow an immediate retry.
      if (requestError === "common.errors.cannotConnect") {
        setErrorMessage(t(requestError));
        return;
      }

      startResendCooldown();

      if (error?.status === 429) {
        setErrorMessage(t("common.errors.tooManyRequests"));
        return;
      }

      if (error && error.status !== undefined && error.status >= 500) {
        setErrorMessage(t("auth.signUp.resendFailed"));
        return;
      }

      // Account-specific failures keep the neutral response.
      setNoticeMessage(t("auth.signUp.resent"));
    } catch {
      setErrorMessage(t("common.errors.generic"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerification(): Promise<void> {
    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);
    setNoticeMessage(null);

    const normalizedToken = token.trim();

    if (!/^\d{8}$/.test(normalizedToken)) {
      setErrorMessage(t("auth.signUp.codeIncomplete"));
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await verifySignUpOtp({
        email,
        token: normalizedToken,
      });

      if (error || !data.session) {
        setErrorMessage(t(requestErrorKey(error) ?? "auth.signUp.codeInvalid"));
        return;
      }

      // Remove the one-time code after verification.
      setToken("");

      // A valid session is now available.
      // Present the onboarding automatically.
      openInitialOnboarding(data.session.user.id);
    } catch (error: unknown) {
      console.error("WWOAH email verification failed:", error);

      setErrorMessage(t("common.errors.generic"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScreenHeader onBack={handleBack} />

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

        {/* Step 1: Account registration */}
        {step === "details" && (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[styles.heading, { color: colors.text }]}
            >
              {t("auth.signUp.title")}
            </Text>

            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {t("auth.signUp.description")}
            </Text>

            <Text style={[styles.label, { color: colors.text }]}>{t("auth.email")}</Text>

            <TextInput
              accessibilityLabel={t("auth.emailLabel")}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                clearError();
              }}
              placeholder={t("auth.emailPlaceholder")}
              placeholderTextColor={colors.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              editable={!isSubmitting}
              style={[
                styles.input,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />

            <Text style={[styles.label, { color: colors.text }]}>{t("auth.password")}</Text>

            <PasswordInput
              accessibilityLabel={t("auth.password")}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                clearError();
              }}
              placeholder={t("auth.newPasswordPlaceholder")}
              autoComplete="new-password"
              textContentType="newPassword"
              editable={!isSubmitting}
            />

            <View>
              <CheckboxRow
                label={t("auth.signUp.age", { age: MIN_AGE })}
                isChecked={isOldEnough}
                disabled={isSubmitting}
                onChange={(value) => {
                  setIsOldEnough(value);
                  clearError();
                }}
              />
              <CheckboxRow
                label={
                  ARE_LEGAL_PAGES_AVAILABLE
                    ? t("auth.signUp.acceptTermsAndRules")
                    : t("auth.signUp.acceptRules")
                }
                isChecked={acceptsRules}
                disabled={isSubmitting}
                onChange={(value) => {
                  setAcceptsRules(value);
                  clearError();
                }}
              />
              <View style={styles.links}>
                {ARE_LEGAL_PAGES_AVAILABLE && (
                  <ReadLink
                    label={t("settings.terms")}
                    accessibilityLabel={t("auth.signUp.readTerms")}
                    onPress={() => void openLegalPage("terms")}
                  />
                )}
                <ReadLink
                  label={t("settings.communityRules")}
                  accessibilityLabel={t("auth.signUp.readRules")}
                  onPress={() => router.push("/community-rules")}
                />
                {ARE_LEGAL_PAGES_AVAILABLE && (
                  <ReadLink
                    label={t("settings.privacy")}
                    accessibilityLabel={t("auth.signUp.readPrivacy")}
                    onPress={() => void openLegalPage("privacy")}
                  />
                )}
              </View>
            </View>

            {errorMessage && (
              <Text accessibilityRole="alert" style={[styles.error, { color: errorColor }]}>
                {errorMessage}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.createAccount")}
              disabled={isSubmitting}
              onPress={() => {
                void handleSignUp();
              }}
              style={({ pressed }) => [
                styles.button,
                (pressed || isSubmitting) && styles.disabledButton,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator color={BrandColors.text.primary} />
              ) : (
                <Text style={styles.buttonText}>{t("common.createAccount")}</Text>
              )}
            </Pressable>

            <Button
              label={t("auth.haveAccount")}
              variant="ghost"
              disabled={isSubmitting}
              onPress={() => {
                setPassword("");
                router.replace({ pathname: "/auth/sign-in", params: { returnTo } });
              }}
            />
          </View>
        )}

        {/* Step 2: Email OTP verification */}
        {step === "verification" && (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[styles.heading, { color: colors.text }]}
            >
              {t("auth.signUp.verifyTitle")}
            </Text>

            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {t("auth.signUp.verifyDescription", { email })}
            </Text>

            <Text style={[styles.label, { color: colors.text }]}>{t("auth.code")}</Text>

            <TextInput
              accessibilityLabel={t("auth.signUp.codeLabel")}
              value={token}
              onChangeText={(value) => {
                setToken(value.replace(/\D/g, "").slice(0, OTP_LENGTH));

                clearError();
              }}
              placeholder="00000000"
              placeholderTextColor={colors.placeholder}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={OTP_LENGTH}
              editable={!isSubmitting}
              style={[
                styles.input,
                styles.codeInput,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />

            {errorMessage && (
              <Text accessibilityRole="alert" style={[styles.error, { color: errorColor }]}>
                {errorMessage}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("auth.signUp.verify")}
              disabled={isSubmitting}
              onPress={() => {
                void handleVerification();
              }}
              style={({ pressed }) => [
                styles.button,
                (pressed || isSubmitting) && styles.disabledButton,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator color={BrandColors.text.primary} />
              ) : (
                <Text style={styles.buttonText}>{t("auth.signUp.verify")}</Text>
              )}
            </Pressable>

            {noticeMessage && (
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.notice, { color: colors.textSecondary }]}
              >
                {noticeMessage}
              </Text>
            )}

            <Button
              label={
                secondsLeft > 0
                  ? t("auth.resendCodeIn", { seconds: secondsLeft })
                  : t("auth.resendCode")
              }
              variant="ghost"
              disabled={isSubmitting || secondsLeft > 0}
              onPress={() => {
                void handleResendCode();
              }}
            />
          </View>
        )}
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

  label: {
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

  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: Space[5],
    // Lines up with the text of the checkboxes.
    paddingLeft: 24 + Space[3],
  },

  link: {
    minHeight: ControlSize.minTouchTarget,
    justifyContent: "center",
  },

  linkText: {
    textDecorationLine: "underline",
  },

  codeInput: {
    // No line height: a fixed one misaligns the placeholder on Android.
    fontFamily: Typography.h2.fontFamily,
    fontSize: Typography.h2.fontSize,
    letterSpacing: 4,
    textAlign: "center",
  },

  error: {
    ...Typography.bodySmall,
  },

  notice: {
    ...Typography.bodySmall,
    textAlign: "center",
  },

  button: {
    minHeight: 52,
    borderRadius: Radius.md,
    backgroundColor: BrandColors.accent.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[4],
    marginTop: Space[2],
  },

  disabledButton: {
    opacity: 0.6,
  },

  buttonText: {
    ...Typography.button,
    color: BrandColors.text.primary,
  },
});
