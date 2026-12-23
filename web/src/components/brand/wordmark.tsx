import { cn } from "@/lib/utils";

/**
 * "W" takes the text colour (black on light, white on dark) and "WOAH" the
 * brand pink, as in docs/handoff/WWOAH_Branding_reference.png.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="WWOAH"
      className={cn("font-display text-2xl font-extrabold leading-none tracking-tight", className)}
    >
      W<span className="text-primary">WOAH</span>
    </span>
  );
}
