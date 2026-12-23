import type { Language } from "@/i18n/language";
import { createPasswordRecoveryClient, supabase } from "@/lib/supabase";

export type EmailSignInInput = {
  email: string;
  password: string;
};

export type EmailSignUpInput = EmailSignInInput & {
  language: Language;
};

export type EmailOtpVerificationInput = {
  email: string;
  token: string;
};

export type PasswordUpdateInput = {
  password: string;
};

type PasswordRecoveryPhase = "pending" | "verified" | "updated" | "closed";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Register a user with email and password.
 * Email confirmation is managed by Supabase Auth, in the given language.
 */
export async function signUpWithEmail({ email, password, language }: EmailSignUpInput) {
  return supabase.auth.signUp({
    email: normalizeEmail(email),
    password,
    options: { data: { language } },
  });
}

/**
 * Keep the account's language, which the emails use when nobody is signed in,
 * such as the one to reset the password.
 */
export async function saveAccountLanguage(language: Language) {
  return supabase.auth.updateUser({ data: { language } });
}

/**
 * Verify the email OTP sent after registration.
 */
export async function verifySignUpOtp({ email, token }: EmailOtpVerificationInput) {
  return supabase.auth.verifyOtp({
    email: normalizeEmail(email),
    token: token.trim(),
    type: "email",
  });
}

/**
 * Send a new registration code to an unverified account.
 */
export async function resendSignUpOtp(email: string) {
  return supabase.auth.resend({
    type: "signup",
    email: normalizeEmail(email),
  });
}

/**
 * Sign in an existing user with email and password.
 * Supabase manages the authenticated session.
 */
export async function signInWithEmail({ email, password }: EmailSignInInput) {
  return supabase.auth.signInWithPassword({
    email: normalizeEmail(email),
    password,
  });
}

/**
 * Creates an isolated password recovery attempt.
 *
 * The same temporary client must be used throughout
 * the recovery process.
 */
export function createPasswordRecovery(email: string) {
  const recoveryClient = createPasswordRecoveryClient();
  const normalizedEmail = normalizeEmail(email);

  let phase: PasswordRecoveryPhase = "pending";
  let isBusy = false;

  /**
   * Prevent concurrent recovery operations.
   */
  async function runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    if (isBusy) {
      throw new Error("A recovery operation is already in progress.");
    }

    isBusy = true;

    try {
      return await operation();
    } finally {
      isBusy = false;
    }
  }

  /**
   * Request or resend the password recovery code.
   */
  function requestCode() {
    return runExclusive(async () => {
      if (phase !== "pending") {
        throw new Error("This recovery attempt is no longer pending.");
      }

      const { error } = await recoveryClient.auth.resetPasswordForEmail(normalizedEmail);

      return { error };
    });
  }

  /**
   * Verify the recovery OTP and establish
   * an isolated authenticated session.
   */
  function verifyCode(token: string) {
    return runExclusive(async () => {
      if (phase !== "pending") {
        throw new Error("This recovery attempt cannot be verified.");
      }

      const { data, error } = await recoveryClient.auth.verifyOtp({
        email: normalizedEmail,
        token: token.trim(),
        type: "recovery",
      });

      if (error) {
        return { error };
      }

      if (!data.session) {
        throw new Error("Unable to establish a recovery session.");
      }

      phase = "verified";

      return { error: null };
    });
  }

  /**
   * Update the password only after successful
   * verification of the recovery OTP.
   */
  function updatePassword({ password }: PasswordUpdateInput) {
    return runExclusive(async () => {
      if (phase !== "verified") {
        throw new Error("Password recovery must be verified first.");
      }

      if (password.length < 12) {
        throw new Error("Password must contain at least 12 characters.");
      }

      const { error } = await recoveryClient.auth.updateUser({
        password,
      });

      if (!error) {
        phase = "updated";
      }

      return { error };
    });
  }

  /**
   * Close the temporary recovery session.
   * Do not explicitly sign out other devices.
   */
  function close() {
    return runExclusive(async () => {
      phase = "closed";

      return recoveryClient.auth.signOut({
        scope: "local",
      });
    });
  }

  return {
    requestCode,
    verifyCode,
    updatePassword,
    close,
  };
}
