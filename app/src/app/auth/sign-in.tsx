import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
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

import { Button } from "@/components/ui/button";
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
import { track } from "@/lib/analytics";
import { resendSignUpOtp, signInWithEmail } from "@/lib/auth";
import { requestErrorKey } from "@/lib/auth-errors";
import { getReturnRoute, leaveAuth, parseReturnTo } from "@/lib/return-to";

export default function SignInScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const { returnTo } = useLocalSearchParams<{
    returnTo?: string;
  }>();

  // Only allow known application destinations.
  // Normal sign-in opens Home.
  // Protected actions return to their requested destination.
  const returnRoute = getReturnRoute(returnTo);

  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
      router.replace(returnRoute);
    }
  }

  /**
   * Open the isolated password recovery flow.
   * Preserve the current sign-in navigation context.
   */
  function handleForgotPassword(): void {
    if (isSubmitting) {
      return;
    }

    clearError();

    // Do not retain the password while recovering the account.
    setPassword("");

    router.push("/auth/reset-password");
  }

  /** Replace this screen so Back returns to the original context. */
  function handleCreateAccount(): void {
    if (isSubmitting) {
      return;
    }

    setPassword("");
    router.replace({
      pathname: "/auth/sign-up",
      params: { returnTo: parseReturnTo(returnTo) },
    });
  }

  async function handleSignIn(): Promise<void> {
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

    if (!password) {
      setErrorMessage(t("auth.errors.password"));
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await signInWithEmail({
        email: normalizedEmail,
        password,
      });

      // Only reported when the password is right: the account was created, but
      // its email was never confirmed. Send another code and finish there.
      if (error?.code === "email_not_confirmed") {
        const { error: resendError } = await resendSignUpOtp(normalizedEmail);
        const requestError = requestErrorKey(resendError);

        if (requestError) {
          setErrorMessage(t(requestError));
          return;
        }

        setPassword("");
        router.replace({
          pathname: "/auth/sign-up",
          params: { returnTo: parseReturnTo(returnTo), confirmEmail: normalizedEmail },
        });
        return;
      }

      if (error || !data.session) {
        setErrorMessage(t(requestErrorKey(error) ?? "auth.signIn.failed"));
        return;
      }

      // Clear sensitive form data after successful authentication.
      setPassword("");
      track("login_completed");

      // Onboarding is optional in WWOAH.
      // Returning users must never be forced through onboarding.
      // They go back to what they were looking at.
      leaveAuth(router, returnTo);
    } catch (error: unknown) {
      console.error("WWOAH sign-in failed:", error);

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

        {/* Sign-in form */}
        <View style={styles.section}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.heading, { color: colors.text }]}
          >
            {t("auth.signIn.title")}
          </Text>

          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {t("auth.signIn.description")}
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
            returnKeyType="next"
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
            placeholder={t("auth.passwordPlaceholder")}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => {
              void handleSignIn();
            }}
            editable={!isSubmitting}
          />

          {/* Password recovery */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("auth.signIn.forgot")}
            accessibilityHint={t("auth.signIn.forgotHint")}
            accessibilityState={{
              disabled: isSubmitting,
            }}
            disabled={isSubmitting}
            onPress={handleForgotPassword}
            style={({ pressed }) => [
              styles.forgotPasswordButton,
              (pressed || isSubmitting) && styles.buttonInactive,
            ]}
          >
            <Text
              style={[
                styles.forgotPasswordText,
                {
                  color: colors.accentText,
                },
              ]}
            >
              {t("auth.signIn.forgot")}
            </Text>
          </Pressable>

          {errorMessage && (
            <Text
              accessibilityRole="alert"
              style={[styles.error, { color: colorScheme === "dark" ? "#FF8A80" : "#C62828" }]}
            >
              {errorMessage}
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("auth.signIn.submitLabel")}
            disabled={isSubmitting}
            onPress={() => {
              void handleSignIn();
            }}
            style={({ pressed }) => [
              styles.button,
              (pressed || isSubmitting) && styles.buttonInactive,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={BrandColors.text.primary} />
            ) : (
              <Text style={styles.buttonText}>{t("common.signIn")}</Text>
            )}
          </Pressable>

          <Button
            label={t("auth.signIn.createAccount")}
            variant="ghost"
            disabled={isSubmitting}
            onPress={handleCreateAccount}
          />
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

  forgotPasswordButton: {
    alignSelf: "flex-end",
    minHeight: ControlSize.minTouchTarget,
    justifyContent: "center",
  },

  forgotPasswordText: {
    ...Typography.bodySmall,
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
});
