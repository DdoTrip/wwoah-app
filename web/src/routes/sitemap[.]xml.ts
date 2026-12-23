import { createFileRoute } from "@tanstack/react-router";

import { legal, LEGAL_TRANSLATIONS } from "@/content/legal";
import { SITE_URL } from "@/lib/site";
import { createAnonClient } from "@/lib/supabase.anon";

/** A sitemap holds up to 50,000 URLs; split it long before that. */
const LOOKS_LIMIT = 1000;
/** The legal pages are not indexed while they are drafts. */
const STATIC_PATHS = [
  "/",
  "/creators",
  ...(legal.isFinal ? Object.entries(LEGAL_TRANSLATIONS).flat() : []),
];

type LookRow = { id: string; updated_at: string; author: { username: string | null } };

const urlEntry = (path: string, lastModified?: string) =>
  `<url><loc>${SITE_URL}${path}</loc>${lastModified ? `<lastmod>${lastModified.slice(0, 10)}</lastmod>` : ""}</url>`;

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { data, error } = await createAnonClient()
          .from("posts")
          .select("id, updated_at, author:profiles!posts_author_id_fkey!inner(username)")
          .eq("is_published", true)
          .order("created_at", { ascending: false })
          .limit(LOOKS_LIMIT)
          .returns<LookRow[]>();

        // The fixed pages are still worth listing without the looks.
        if (error) {
          console.error(`Sitemap query failed: ${error.code}`);
        }

        const looks = data ?? [];
        // Usernames only contain letters, numbers, "." and "_": no escaping needed.
        const usernames = new Set(
          looks.flatMap(({ author }) => (author.username ? [author.username] : [])),
        );
        const entries = [
          ...STATIC_PATHS.map((path) => urlEntry(path)),
          ...[...usernames].map((username) => urlEntry(`/@${username}`)),
          ...looks.map((look) => urlEntry(`/look/${look.id}`, look.updated_at)),
        ];

        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`,
          {
            headers: {
              "content-type": "application/xml; charset=utf-8",
              "cache-control": "public, max-age=3600",
            },
          },
        );
      },
    },
  },
});
