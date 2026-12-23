import { createFileRoute } from "@tanstack/react-router";

import { isPostId } from "@/lib/public-content";
import { createAnonClient } from "@/lib/supabase.anon";

/** Longer than any video (60 s) with room for pauses. */
const VIDEO_URL_TTL_SECONDS = 30 * 60;

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });

/**
 * Sends the player to a signed URL made at that moment. Storage serves the
 * file itself, with the byte ranges that Safari needs.
 */
export const Route = createFileRoute("/media/video/$postId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!isPostId(params.postId)) {
          return notFound();
        }

        const client = createAnonClient();
        const { data: post, error } = await client
          .from("posts")
          .select("video_path")
          .eq("id", params.postId)
          .eq("is_published", true)
          .maybeSingle<{ video_path: string }>();

        if (error) {
          throw new Error(`Video query failed: ${error.code}`);
        }

        if (!post) {
          return notFound();
        }

        const { data: signed } = await client.storage
          .from("post-videos")
          .createSignedUrl(post.video_path, VIDEO_URL_TTL_SECONDS);

        if (!signed) {
          return notFound();
        }

        return new Response(null, {
          status: 302,
          headers: { location: signed.signedUrl, "cache-control": "no-store" },
        });
      },
    },
  },
});
