import "react-native-url-polyfill/auto";
import "expo-sqlite/localStorage/install";

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error("Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
}

/**
 * Primary Supabase client.
 * Manages persistent authentication and application data.
 */
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** A client whose session lives in memory, apart from the application's own. */
const createIsolatedClient = (storageKey: string) =>
  createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      storageKey,
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

/**
 * Creates an isolated client for a password recovery attempt.
 * Recovery sessions must not be shared with the application's
 * primary authentication context.
 */
export const createPasswordRecoveryClient = () => createIsolatedClient("wwoah-password-recovery");

/** Creates an isolated client to check the password before something that can't be undone. */
export const createReauthenticationClient = () => createIsolatedClient("wwoah-reauthentication");
