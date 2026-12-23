import { createFileRoute } from "@tanstack/react-router";

import { isPostId } from "@/lib/public-content";
import { createAnonClient } from "@/lib/supabase.anon";

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });

/**
 * Cover of a public look, at an address that does not expire: sharing previews
 * and search engines read it long after the page was rendered.
 *
 * Cached for five minutes only, so a look that is deleted or made private
 * disappears soon.
 */
export const Route = createFileRoute("/media/poster/$postId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!isPostId(params.postId)) {
          return notFound();
        }

        const client = createAnonClient();
        const { data: post, error } = await client
          .from("posts")
          .select("poster_path")
          .eq("id", params.postId)
          .eq("is_published", true)
          .maybeSingle<{ poster_path: string | null }>();

        if (error) {
          throw new Error(`Poster query failed: ${error.code}`);
        }

        if (!post?.poster_path) {
          return notFound();
        }

        const { data: image } = await client.storage
          .from("post-posters")
          .download(post.poster_path);

        if (!image) {
          return notFound();
        }

        return new Response(image, {
          headers: {
            "content-type": image.type === "image/webp" ? "image/webp" : "image/jpeg",
            "cache-control": "public, max-age=300",
          },
        });
      },
    },
  },
});
