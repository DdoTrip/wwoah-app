import { Link } from "@tanstack/react-router";

import { lookTitle } from "@/lib/format";
import type { LookTile } from "@/lib/public-content";

export function LookGrid({
  looks,
  showAuthor = false,
}: {
  looks: LookTile[];
  showAuthor?: boolean;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {looks.map((look) => (
        <li key={look.id}>
          <Link
            to="/look/$postId"
            params={{ postId: look.id }}
            className="group block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <span className="block aspect-[9/16] overflow-hidden rounded-lg bg-muted">
              {look.hasPoster && (
                <img
                  src={`/media/poster/${look.id}`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
                />
              )}
            </span>
            <span className="mt-2 line-clamp-2 text-sm font-semibold">
              {showAuthor && look.username ? `@${look.username}` : lookTitle(look.caption)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
