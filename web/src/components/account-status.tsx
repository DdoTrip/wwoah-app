import { Button } from "@/components/ui/button";
import { homeCopy } from "@/content/home";
import { useAuthSession } from "@/lib/auth-session";
import { cn } from "@/lib/utils";

/**
 * Session-aware slot. Guests keep the public early-access CTA; web sign-in
 * is intentionally not part of the MVP landing.
 */
export function AccountStatus({ className }: { className?: string }) {
  const { status, username, signOut } = useAuthSession();

  if (status !== "authenticated") {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="text-xs font-semibold">
        {username ? `@${username}` : homeCopy.account.signedIn}
      </span>
      <Button
        variant="outline"
        className="min-h-11 text-foreground"
        onClick={() => {
          void signOut();
        }}
      >
        {homeCopy.account.signOut}
      </Button>
    </div>
  );
}
