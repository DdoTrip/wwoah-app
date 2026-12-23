import lipsImage from "@/assets/wwoah-lips.png";
import { Wordmark } from "@/components/brand/wordmark";
import { cn } from "@/lib/utils";

const sizes = {
  md: { lips: "h-10", wordmark: "text-2xl" },
  lg: { lips: "h-16 sm:h-20", wordmark: "text-4xl sm:text-5xl" },
} as const;

/** Horizontal logo: lips symbol plus wordmark. */
export function Logo({
  size = "md",
  className,
}: {
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <img
        src={lipsImage}
        alt=""
        width={240}
        height={186}
        className={cn("w-auto", sizes[size].lips)}
      />
      <Wordmark className={sizes[size].wordmark} />
    </span>
  );
}
