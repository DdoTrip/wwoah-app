import { getAvatarUrl } from "@/lib/avatar";
import type { PostCategory } from "@/lib/create-post";
import { type FeedCursor, signPosterPaths } from "@/lib/feed";
import { supabase } from "@/lib/supabase";

/**
 * Looks as tiles (profiles, Saved and Discover) and creators as rows.
 * What each viewer may see is decided by RLS; search and ranking live in
 * migration 013.
 */

export const LOOKS_PAGE_SIZE = 18;
const TRENDING_LIMIT = 12;
const CREATORS_LIMIT = 20;

export type LookTile = {
  postId: string;
  caption: string | null;
  posterUrl: string | null;
  isResult: boolean;
};

export type LooksPage<Cursor> = {
  items: LookTile[];
  nextCursor: Cursor | null;
};

type TileRow = {
  id: string;
  created_at: string;
  caption: string | null;
  poster_path: string | null;
};

const TILE_COLUMNS = "id, created_at, caption, poster_path";

async function toTiles(rows: (TileRow & { isResult: boolean })[]): Promise<LookTile[]> {
  const posterUrls = await signPosterPaths(
    rows.flatMap((row) => (row.poster_path ? [row.poster_path] : [])),
  );

  return rows.map((row) => ({
    postId: row.id,
    caption: row.caption,
    posterUrl: row.poster_path ? (posterUrls.get(row.poster_path) ?? null) : null,
    isResult: row.isResult,
  }));
}

/** Newest first; the id breaks ties so no look is skipped between pages. */
function beforeCursor({ createdAt, id }: FeedCursor): string {
  return `created_at.lt."${createdAt}",and(created_at.eq."${createdAt}",id.lt.${id})`;
}

async function toPage(rows: TileRow[], isResult: boolean): Promise<LooksPage<FeedCursor>> {
  const page = rows.slice(0, LOOKS_PAGE_SIZE);
  const last = page.at(-1);

  return {
    items: await toTiles(page.map((row) => ({ ...row, isResult }))),
    nextCursor:
      rows.length > LOOKS_PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

/** A profile's tutorials ("posts") or its published Results ("recreations"). */
export async function fetchProfileLooks(
  profileId: string,
  kind: "posts" | "recreations",
  cursor: FeedCursor | null,
): Promise<LooksPage<FeedCursor>> {
  const result = "result_of:recreations!recreations_result_post_id_fkey";
  let query = supabase
    .from("posts")
    .select(`${TILE_COLUMNS}, ${result}${kind === "recreations" ? "!inner" : ""}(id)`)
    .eq("author_id", profileId)
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(LOOKS_PAGE_SIZE + 1);

  if (kind === "posts") {
    query = query.is("result_of", null);
  }

  if (cursor) {
    query = query.or(beforeCursor(cursor));
  }

  const { data, error } = await query.returns<TileRow[]>();

  if (error) {
    throw error;
  }

  return toPage(data, kind === "recreations");
}

export type LookSearch = {
  query: string;
  category: PostCategory | null;
};

/** Tutorials that contain every word, in one category or in all of them. */
export async function searchLooks(
  { query: text, category }: LookSearch,
  cursor: FeedCursor | null,
): Promise<LooksPage<FeedCursor>> {
  let query = supabase
    .rpc("search_looks", { p_query: text || null, p_category: category })
    .select(TILE_COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(LOOKS_PAGE_SIZE + 1);

  if (cursor) {
    query = query.or(beforeCursor(cursor));
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return toPage(data as TileRow[], false);
}

/** Looks people are recreating and reacting to this month, best first. */
export async function fetchTrendingLooks(): Promise<LookTile[]> {
  const ranking = await supabase
    .rpc("trending_looks", { p_limit: TRENDING_LIMIT })
    .returns<{ post_id: string }[]>();

  if (ranking.error) {
    throw ranking.error;
  }

  const ids = (ranking.data as { post_id: string }[]).map((row) => row.post_id);

  if (ids.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from("posts")
    .select(TILE_COLUMNS)
    .in("id", ids)
    .returns<TileRow[]>();

  if (error) {
    throw error;
  }

  const byId = new Map(data.map((row) => [row.id, row]));

  return toTiles(
    ids.flatMap((id) => {
      const row = byId.get(id);

      return row ? [{ ...row, isResult: false }] : [];
    }),
  );
}

export type SavedCursor = { createdAt: string; postId: string };

type SavedRow = {
  post_id: string;
  created_at: string;
  post: (TileRow & { is_published: boolean; result_of: { id: string }[] | null }) | null;
};

/**
 * The viewer's saved looks, last saved first. Saves are private (RLS). A post
 * they can no longer see comes back empty and is left out.
 */
export async function fetchSavedLooks(
  viewerId: string,
  cursor: SavedCursor | null,
): Promise<LooksPage<SavedCursor>> {
  let query = supabase
    .from("saves")
    .select(
      `post_id, created_at,
       post:posts(${TILE_COLUMNS}, is_published,
         result_of:recreations!recreations_result_post_id_fkey(id))`,
    )
    .eq("user_id", viewerId)
    .order("created_at", { ascending: false })
    .order("post_id", { ascending: false })
    .limit(LOOKS_PAGE_SIZE + 1);

  if (cursor) {
    const { createdAt, postId } = cursor;

    query = query.or(
      `created_at.lt."${createdAt}",and(created_at.eq."${createdAt}",post_id.lt.${postId})`,
    );
  }

  const { data, error } = await query.returns<SavedRow[]>();

  if (error) {
    throw error;
  }

  const page = data.slice(0, LOOKS_PAGE_SIZE);
  const last = page.at(-1);

  return {
    items: await toTiles(
      page.flatMap(({ post }) =>
        post?.is_published ? [{ ...post, isResult: (post.result_of?.length ?? 0) > 0 }] : [],
      ),
    ),
    nextCursor:
      data.length > LOOKS_PAGE_SIZE && last
        ? { createdAt: last.created_at, postId: last.post_id }
        : null,
  };
}

export type CreatorSummary = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

type CreatorRow = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_path: string | null;
};

/** Creators by name, or the ones to suggest when there is no query. */
export async function searchCreators(query: string): Promise<CreatorSummary[]> {
  const { data, error } = await supabase
    .rpc("search_creators", { p_query: query || null, p_limit: CREATORS_LIMIT })
    .returns<CreatorRow[]>();

  if (error) {
    throw error;
  }

  return (data as CreatorRow[]).map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: getAvatarUrl(row.avatar_path),
  }));
}
