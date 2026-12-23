import { User } from "lucide-react";

import { cn } from "@/lib/utils";

/** Decorative: the name is always written next to it. */
export function Avatar({ url, className }: { url: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground",
        className,
      )}
    >
      {url ? (
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <User className="size-1/2" aria-hidden="true" />
      )}
    </span>
  );
}
