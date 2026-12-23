import { createServerFn } from "@tanstack/react-start";

import { createAnonClient } from "./supabase.anon";

/**
 * Looks and creators for the public pages. Everything is read as a guest, so
 * RLS decides: drafts and private accounts come back as "not found".
 *
 * Images and videos are never linked directly: their signed URLs expire, and
 * a shared link has to keep working. See routes/media.
 */

const CREATOR_LOOKS_LIMIT = 24;
const LOOK_RESULTS_LIMIT = 12;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Keep aligned with profiles_username_format and profiles_username_length. */
const USERNAME = /^[A-Za-z0-9._]{3,30}$/;

export function isPostId(value: string): boolean {
  return UUID.test(value);
}

export type LookTile = {
  id: string;
  caption: string | null;
  hasPoster: boolean;
  username: string | null;
};

export type PublicLook = {
  id: string;
  caption: string | null;
  difficulty: number | null;
  tags: string[];
  createdAt: string;
  hasPoster: boolean;
  author: {
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
  };
  recipe: {
    minutes: number | null;
    steps: { position: number; title: string | null; instruction: string }[];
    products: { position: number; brand: string; name: string; shade: string | null }[];
  } | null;
  /** Set when this look is somebody's Result of another look. */
  original: { id: string; caption: string | null; username: string | null } | null;
  results: LookTile[];
};

type LookRow = {
  id: string;
  caption: string | null;
  difficulty: number | null;
  tags: string[];
  created_at: string;
  poster_path: string | null;
  author: {
    username: string | null;
    display_name: string | null;
    avatar_path: string | null;
  } | null;
  recipe: {
    estimated_minutes: number | null;
    steps: { position: number; title: string | null; instruction: string }[] | null;
    products: { position: number; brand: string; name: string; shade: string | null }[] | null;
  } | null;
  result_of:
    | {
        original: {
          id: string;
          caption: string | null;
          author: { username: string | null } | null;
        } | null;
      }[]
    | null;
};

type ResultRow = {
  result: {
    id: string;
    caption: string | null;
    poster_path: string | null;
    author: { username: string | null } | null;
  };
};

const LOOK_COLUMNS = `
  id, caption, difficulty, tags, created_at, poster_path,
  author:profiles!posts_author_id_fkey(username, display_name, avatar_path),
  recipe:recipes(
    estimated_minutes,
    steps:recipe_steps(position, title, instruction),
    products:recipe_products(position, brand, name, shade)
  ),
  result_of:recreations!recreations_result_post_id_fkey(
    original:posts!recreations_original_post_id_fkey(
      id, caption, author:profiles!posts_author_id_fkey(username)
    )
  )
`;

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

function avatarUrl(client: ReturnType<typeof createAnonClient>, path: string | null) {
  return path ? client.storage.from("avatars").getPublicUrl(path).data.publicUrl : null;
}

export const fetchPublicLook = createServerFn({ method: "GET" })
  .validator((postId: string) => postId)
  .handler(async ({ data: postId }): Promise<PublicLook | null> => {
    if (!isPostId(postId)) {
      return null;
    }

    const client = createAnonClient();
    const [look, results] = await Promise.all([
      client
        .from("posts")
        .select(LOOK_COLUMNS)
        .eq("id", postId)
        .eq("is_published", true)
        .maybeSingle<LookRow>(),
      client
        .from("recreations")
        .select(
          `result:posts!recreations_result_post_id_fkey!inner(
             id, caption, created_at, poster_path,
             author:profiles!posts_author_id_fkey(username))`,
        )
        .eq("original_post_id", postId)
        .eq("result.is_published", true)
        .order("result(created_at)", { ascending: false })
        .limit(LOOK_RESULTS_LIMIT)
        .returns<ResultRow[]>(),
    ]);

    if (look.error) {
      throw new Error(`Look query failed: ${look.error.code}`);
    }

    if (results.error) {
      throw new Error(`Results query failed: ${results.error.code}`);
    }

    const row = look.data;

    if (!row) {
      return null;
    }

    const steps = [...(row.recipe?.steps ?? [])].sort(byPosition);
    const original = row.result_of?.[0]?.original ?? null;

    return {
      id: row.id,
      caption: row.caption,
      difficulty: row.difficulty,
      tags: row.tags,
      createdAt: row.created_at,
      hasPoster: row.poster_path !== null,
      author: {
        username: row.author?.username ?? null,
        displayName: row.author?.display_name ?? null,
        avatarUrl: avatarUrl(client, row.author?.avatar_path ?? null),
      },
      recipe:
        row.recipe && steps.length > 0
          ? {
              minutes: row.recipe.estimated_minutes,
              steps,
              products: [...(row.recipe.products ?? [])].sort(byPosition),
            }
          : null,
      original: original && {
        id: original.id,
        caption: original.caption,
        username: original.author?.username ?? null,
      },
      results: results.data.map(({ result }) => ({
        id: result.id,
        caption: result.caption,
        hasPoster: result.poster_path !== null,
        username: result.author?.username ?? null,
      })),
    };
  });

export type PublicCreator = {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
} & (
  | { isPrivate: true }
  | {
      isPrivate: false;
      bio: string | null;
      totals: { followers: number; following: number; woahs: number };
      tutorials: LookTile[];
      results: LookTile[];
    }
);

type CreatorRow = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_path: string | null;
  is_private: boolean;
};

type CreatorLookRow = {
  id: string;
  caption: string | null;
  poster_path: string | null;
  result_of: { id: string }[] | null;
};

export const fetchPublicCreator = createServerFn({ method: "GET" })
  .validator((username: string) => username)
  .handler(async ({ data: username }): Promise<PublicCreator | null> => {
    if (!USERNAME.test(username)) {
      return null;
    }

    const client = createAnonClient();
    const { data: profile, error } = await client
      .from("profiles")
      .select("id, username, display_name, bio, avatar_path, is_private")
      // Usernames ignore case. "_" is a wildcard in ILIKE, so it is escaped.
      .ilike("username", username.replace(/_/g, "\\_"))
      .maybeSingle<CreatorRow>();

    if (error) {
      throw new Error(`Creator query failed: ${error.code}`);
    }

    if (!profile) {
      return null;
    }

    const identity = {
      username: profile.username,
      displayName: profile.display_name,
      avatarUrl: avatarUrl(client, profile.avatar_path),
    };

    if (profile.is_private) {
      return { ...identity, isPrivate: true };
    }

    const looksOf = (kind: "tutorials" | "results") => {
      const join = kind === "results" ? "!inner" : "";
      const query = client
        .from("posts")
        .select(
          `id, caption, poster_path,
           result_of:recreations!recreations_result_post_id_fkey${join}(id)`,
        )
        .eq("author_id", profile.id)
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(CREATOR_LOOKS_LIMIT);

      return (kind === "tutorials" ? query.is("result_of", null) : query).returns<
        CreatorLookRow[]
      >();
    };

    const [totals, tutorials, results] = await Promise.all([
      client
        .rpc("profile_totals", { p_profile_id: profile.id })
        .maybeSingle<{ followers: number; following: number; woahs: number }>(),
      looksOf("tutorials"),
      looksOf("results"),
    ]);
    const failure = totals.error ?? tutorials.error ?? results.error;

    if (failure) {
      throw new Error(`Creator page query failed: ${failure.code}`);
    }

    const toTile = (row: CreatorLookRow): LookTile => ({
      id: row.id,
      caption: row.caption,
      hasPoster: row.poster_path !== null,
      username: profile.username,
    });

    return {
      ...identity,
      isPrivate: false,
      bio: profile.bio,
      totals: totals.data ?? { followers: 0, following: 0, woahs: 0 },
      tutorials: (tutorials.data ?? []).map(toTile),
      results: (results.data ?? []).map(toTile),
    };
  });
