import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";

type AuthSessionValue = {
  status: "loading" | "guest" | "authenticated";
  username: string | null;
  signOut: () => Promise<void>;
};

const AuthSessionContext = createContext<AuthSessionValue | undefined>(undefined);

/**
 * Visitors without a stored session never download the Supabase client,
 * so the public landing stays light and works without Supabase variables.
 */
function hasStoredSession(): boolean {
  try {
    return Object.keys(window.localStorage).some(
      (key) => key.startsWith("sb-") && key.endsWith("-auth-token"),
    );
  } catch {
    // Storage can be blocked by the browser.
    return false;
  }
}

async function loadClient() {
  const { getSupabaseBrowserClient } = await import("./supabase.browser");
  return getSupabaseBrowserClient();
}

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  // The server and the first client render agree on "loading".
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<{ userId: string; username: string | null } | null>(null);

  useEffect(() => {
    if (!hasStoredSession()) {
      setSession(null);
      return;
    }

    let isActive = true;
    let unsubscribe: (() => void) | undefined;

    loadClient()
      .then((client) => {
        if (!isActive) {
          return;
        }

        const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
          setSession(nextSession);
        });

        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch(() => {
        if (isActive) {
          setSession(null);
        }
      });

    return () => {
      isActive = false;
      unsubscribe?.();
    };
  }, []);

  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (!userId) {
      return;
    }

    let isActive = true;

    loadClient()
      .then((client) => client.from("profiles").select("username").eq("id", userId).single())
      .then(({ data }) => {
        if (isActive) {
          setProfile({ userId, username: (data?.username as string | null | undefined) ?? null });
        }
      })
      .catch(() => {
        // The username is optional decoration; the session stays valid.
      });

    return () => {
      isActive = false;
    };
  }, [userId]);

  const signOut = useCallback(async () => {
    const client = await loadClient();
    // Only this browser: other devices keep their session.
    await client.auth.signOut({ scope: "local" });
  }, []);

  const value = useMemo<AuthSessionValue>(
    () => ({
      status: session === undefined ? "loading" : session ? "authenticated" : "guest",
      // Never show data that belongs to a previous account.
      username: profile && profile.userId === userId ? profile.username : null,
      signOut,
    }),
    [session, profile, userId, signOut],
  );

  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>;
}

export function useAuthSession(): AuthSessionValue {
  const value = useContext(AuthSessionContext);

  if (!value) {
    throw new Error("useAuthSession must be used within AuthSessionProvider");
  }

  return value;
}
