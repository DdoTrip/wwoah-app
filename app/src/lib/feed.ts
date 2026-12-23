import { getAvatarUrl } from "@/lib/avatar";
import { fetchViewerFollowStates, type FollowState } from "@/lib/follow";
import { setAttempts } from "@/lib/recreate-store";
import { fetchAttempts } from "@/lib/recreations";
import { fetchViewerPostFlags } from "@/lib/social";
import { supabase } from "@/lib/supabase";

/**
 * Feed data access.
 *
 * Authorization lives in Postgres RLS and Storage policies: this module only
 * shapes what the signed-in user (or guest) is already allowed to read.
 */

const VIDEO_BUCKET = "post-videos";
const POSTER_BUCKET = "post-posters";

/**
 * Signed URLs are bearer links: keep them short-lived (see migration 003).
 * Media is re-signed before playback once it is close to expiring.
 */
export const MEDIA_URL_TTL_SECONDS = 30 * 60;
const MEDIA_URL_REFRESH_MARGIN_MS = 5 * 60 * 1000;

export const FEED_PAGE_SIZE = 8;

export type FeedTab = "for-you" | "following";

export type FeedCursor = {
  createdAt: string;
  id: string;
};

export type FeedCreator = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  /** Private accounts get a follow request instead of a direct follow. */
  isPrivate: boolean;
  /** The signed-in viewer's relationship; always "none" for guests. */
  viewerFollow: FollowState;
};

export type FeedRecipeSummary = {
  minutes: number | null;
  stepCount: number;
};

/** Present when the post is a published Result of another tutorial. */
export type FeedResultOrigin = {
  postId: string;
  caption: string | null;
  creatorUsername: string | null;
  posterPath: string | null;
};

export type FeedPost = {
  id: string;
  createdAt: string;
  caption: string | null;
  category: string | null;
  difficulty: number | null;
  tags: string[];
  videoPath: string;
  posterPath: string | null;
  /** Null when the viewer may not read the object or signing failed. */
  videoUrl: string | null;
  posterUrl: string | null;
  /** Epoch ms after which videoUrl/posterUrl must be refreshed. */
  mediaExpiresAt: number;
  creator: FeedCreator;
  recipe: FeedRecipeSummary | null;
  isResult: boolean;
  /** The look a Result was made from. Null when the viewer may not see it or it was deleted. */
  resultOf: FeedResultOrigin | null;
  woahCount: number;
  commentCount: number;
  /** The signed-in viewer's own state; always false for guests. */
  viewerHasWoah: boolean;
  viewerHasSaved: boolean;
};

export type FeedPage = {
  posts: FeedPost[];
  nextCursor: FeedCursor | null;
};

type CountRow = { count: number }[] | null;

type FeedRow = {
  id: string;
  created_at: string;
  caption: string | null;
  category: string | null;
  difficulty: number | null;
  tags: string[] | null;
  video_path: string;
  poster_path: string | null;
  author: {
    id: string;
    username: string | null;
    display_name: string | null;
    avatar_path: string | null;
    is_private: boolean;
  } | null;
  recipe: { estimated_minutes: number | null; steps: CountRow } | null;
  woahs: CountRow;
  comments: CountRow;
  result_of:
    | {
        original: {
          id: string;
          caption: string | null;
          poster_path: string | null;
          author: { username: string | null } | null;
        } | null;
      }[]
    | null;
};

const FEED_COLUMNS = `
  id, created_at, caption, category, difficulty, tags, video_path, poster_path,
  author:profiles!posts_author_id_fkey(id, username, display_name, avatar_path, is_private),
  recipe:recipes(estimated_minutes, steps:recipe_steps(count)),
  woahs(count),
  comments(count),
  result_of:recreations!recreations_result_post_id_fkey(
    original:posts!recreations_original_post_id_fkey(
      id, caption, poster_path, author:profiles!posts_author_id_fkey(username)
    )
  )
`;

function readCount(rows: CountRow): number {
  return rows?.[0]?.count ?? 0;
}

/** Returns path -> signed URL for every path the viewer may read. */
async function signPaths(bucket: string, paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();

  if (paths.length === 0) {
    return urls;
  }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrls(paths, MEDIA_URL_TTL_SECONDS);

  // A signing failure must not hide the posts: each one falls back to its
  // own "media unavailable" state instead of failing the whole page.
  if (error || !data) {
    return urls;
  }

  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) {
      urls.set(item.path, item.signedUrl);
    }
  }

  return urls;
}

/** Signed poster URLs (path -> URL) for thumbnails outside the feed. */
export function signPosterPaths(paths: string[]): Promise<Map<string, string>> {
  return signPaths(POSTER_BUCKET, paths);
}

async function attachMedia(posts: FeedPost[]): Promise<FeedPost[]> {
  const expiresAt = Date.now() + MEDIA_URL_TTL_SECONDS * 1000;
  const posterPaths = posts.flatMap((post) => (post.posterPath ? [post.posterPath] : []));

  const [videoUrls, posterUrls] = await Promise.all([
    signPaths(
      VIDEO_BUCKET,
      posts.map((post) => post.videoPath),
    ),
    signPaths(POSTER_BUCKET, posterPaths),
  ]);

  return posts.map((post) => ({
    ...post,
    videoUrl: videoUrls.get(post.videoPath) ?? null,
    posterUrl: post.posterPath ? (posterUrls.get(post.posterPath) ?? null) : null,
    mediaExpiresAt: expiresAt,
  }));
}

function toFeedPost(row: FeedRow): FeedPost {
  const origin = row.result_of?.[0]?.original ?? null;

  return {
    id: row.id,
    createdAt: row.created_at,
    caption: row.caption,
    category: row.category,
    difficulty: row.difficulty,
    tags: row.tags ?? [],
    videoPath: row.video_path,
    posterPath: row.poster_path,
    videoUrl: null,
    posterUrl: null,
    mediaExpiresAt: 0,
    creator: {
      id: row.author?.id ?? "",
      username: row.author?.username ?? null,
      displayName: row.author?.display_name ?? null,
      avatarUrl: getAvatarUrl(row.author?.avatar_path ?? null),
      isPrivate: row.author?.is_private ?? false,
      viewerFollow: "none",
    },
    recipe: row.recipe
      ? { minutes: row.recipe.estimated_minutes, stepCount: readCount(row.recipe.steps) }
      : null,
    isResult: (row.result_of ?? []).length > 0,
    resultOf: origin
      ? {
          postId: origin.id,
          caption: origin.caption,
          creatorUsername: origin.author?.username ?? null,
          posterPath: origin.poster_path,
        }
      : null,
    woahCount: readCount(row.woahs),
    commentCount: readCount(row.comments),
    viewerHasWoah: false,
    viewerHasSaved: false,
  };
}

/** Marks the viewer's WOAH, Save and Follow state on each post. */
async function attachViewerFlags(posts: FeedPost[], viewerId: string | null): Promise<FeedPost[]> {
  if (!viewerId || posts.length === 0) {
    return posts;
  }

  const [flags, follows] = await Promise.all([
    fetchViewerPostFlags(
      viewerId,
      posts.map((post) => post.id),
    ),
    fetchViewerFollowStates(
      viewerId,
      posts.map((post) => post.creator.id),
    ),
  ]);

  return posts.map((post) => ({
    ...post,
    viewerHasWoah: flags.woahed.has(post.id),
    viewerHasSaved: flags.saved.has(post.id),
    creator: { ...post.creator, viewerFollow: follows.get(post.creator.id) ?? "none" },
  }));
}

/**
 * Loads the viewer's Recreate attempts for these posts in the background.
 * Until they arrive, or if they fail, the button says "Recreate" and the
 * Recipe it opens loads the attempt again.
 */
function loadRecreateAttempts(posts: FeedPost[], viewerId: string | null): void {
  if (!viewerId) {
    return;
  }

  const tutorialIds = [
    ...new Set(posts.flatMap((post) => (post.isResult ? (post.resultOf?.postId ?? []) : post.id))),
  ];

  fetchAttempts(viewerId, tutorialIds).then(
    (attempts) =>
      setAttempts(
        viewerId,
        tutorialIds.map((postId) => [postId, attempts.get(postId) ?? null] as const),
      ),
    () => undefined,
  );
}

async function getFollowedIds(viewerId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", viewerId);

  if (error) {
    throw error;
  }

  return data.map((row) => row.following_id as string);
}

/**
 * Loads one page of the feed, newest first, using a keyset cursor so pages
 * stay stable while new posts are published.
 *
 * For You is chronological for the alpha (ranking is out of MVP scope).
 * Following requires a signed-in viewer and returns an empty page otherwise.
 */
export async function fetchFeedPage(options: {
  tab: FeedTab;
  viewerId: string | null;
  cursor?: FeedCursor | null;
  pageSize?: number;
}): Promise<FeedPage> {
  const { tab, viewerId, cursor = null, pageSize = FEED_PAGE_SIZE } = options;

  let authorIds: string[] | null = null;

  if (tab === "following") {
    if (!viewerId) {
      return { posts: [], nextCursor: null };
    }

    authorIds = await getFollowedIds(viewerId);

    if (authorIds.length === 0) {
      return { posts: [], nextCursor: null };
    }
  }

  let query = supabase
    .from("posts")
    .select(FEED_COLUMNS)
    // RLS also lets authors read their own drafts; the feed never shows them.
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    // One extra row tells us whether another page exists.
    .limit(pageSize + 1);

  if (authorIds) {
    query = query.in("author_id", authorIds);
  }

  if (cursor) {
    query = query.or(
      `created_at.lt."${cursor.createdAt}",and(created_at.eq."${cursor.createdAt}",id.lt.${cursor.id})`,
    );
  }

  const { data, error } = await query.returns<FeedRow[]>();

  if (error) {
    throw error;
  }

  const rows = data.slice(0, pageSize);
  const last = rows.at(-1);

  return {
    posts: await completePosts(rows.map(toFeedPost), viewerId),
    nextCursor: data.length > pageSize && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

/**
 * Adds the signed media and the viewer's own state. That state is part of the
 * post: without it a reload would show actions already taken as not taken.
 */
async function completePosts(base: FeedPost[], viewerId: string | null): Promise<FeedPost[]> {
  const [withMedia, withFlags] = await Promise.all([
    attachMedia(base),
    attachViewerFlags(base, viewerId),
  ]);
  loadRecreateAttempts(base, viewerId);

  return withMedia.map((post, index) => ({
    ...post,
    viewerHasWoah: withFlags[index].viewerHasWoah,
    viewerHasSaved: withFlags[index].viewerHasSaved,
    creator: withFlags[index].creator,
  }));
}

/**
 * One published post on its own, tutorial or Result. Null when it does not
 * exist or the viewer may not see it.
 */
export async function fetchPost(postId: string, viewerId: string | null): Promise<FeedPost | null> {
  const { data, error } = await supabase
    .from("posts")
    .select(FEED_COLUMNS)
    .eq("id", postId)
    .eq("is_published", true)
    .maybeSingle<FeedRow>();

  if (error) {
    throw error;
  }

  return data ? (await completePosts([toFeedPost(data)], viewerId))[0] : null;
}

/** True when a post's signed media should be refreshed before playback. */
export function needsMediaRefresh(post: FeedPost, now = Date.now()): boolean {
  return post.mediaExpiresAt - now < MEDIA_URL_REFRESH_MARGIN_MS;
}

/**
 * Re-signs media for posts that are about to expire; others are returned as-is.
 * `force` re-signs every post, e.g. when the viewer retries a failed video.
 */
export async function refreshMedia(
  posts: FeedPost[],
  { force = false }: { force?: boolean } = {},
): Promise<FeedPost[]> {
  const stale = force ? posts : posts.filter((post) => needsMediaRefresh(post));

  if (stale.length === 0) {
    return posts;
  }

  const refreshed = new Map((await attachMedia(stale)).map((post) => [post.id, post]));

  return posts.map((post) => {
    const next = refreshed.get(post.id);

    // Signing failed (e.g. offline): keep the URLs we had instead of
    // turning a playable post into an unavailable one.
    if (!next || (next.videoUrl === null && post.videoUrl !== null)) {
      return post;
    }

    return { ...next, posterUrl: next.posterUrl ?? post.posterUrl };
  });
}
