import { MEDIA_URL_TTL_SECONDS } from "@/lib/feed";
import { supabase } from "@/lib/supabase";

/**
 * Read-only WOAH Recipe data access.
 *
 * Visibility is enforced by RLS: a post the viewer may not read (private
 * author, draft) simply comes back as "not found".
 */

export type RecipeStep = {
  id: string;
  position: number;
  title: string | null;
  instruction: string;
};

export type RecipeProduct = {
  id: string;
  position: number;
  brand: string;
  name: string;
  shade: string | null;
  /** Position of the step it is used in, if any. */
  stepPosition: number | null;
};

export type RecipeDetail = {
  postId: string;
  caption: string | null;
  difficulty: number | null;
  creatorId: string | null;
  creatorUsername: string | null;
  posterUrl: string | null;
  videoPath: string;
  minutes: number | null;
  steps: RecipeStep[];
  products: RecipeProduct[];
};

type RecipeRow = {
  id: string;
  caption: string | null;
  difficulty: number | null;
  poster_path: string | null;
  video_path: string;
  author: { id: string; username: string | null } | null;
  recipe: {
    estimated_minutes: number | null;
    steps: { id: string; position: number; title: string | null; instruction: string }[] | null;
    products:
      | {
          id: string;
          position: number;
          brand: string;
          name: string;
          shade: string | null;
          step_position: number | null;
        }[]
      | null;
  } | null;
};

const RECIPE_COLUMNS = `
  id, caption, difficulty, poster_path, video_path,
  author:profiles!posts_author_id_fkey(id, username),
  recipe:recipes(
    estimated_minutes,
    steps:recipe_steps(id, position, title, instruction),
    products:recipe_products(id, position, brand, name, shade, step_position)
  )
`;

async function signPoster(path: string | null): Promise<string | null> {
  if (!path) {
    return null;
  }

  const { data, error } = await supabase.storage
    .from("post-posters")
    .createSignedUrl(path, MEDIA_URL_TTL_SECONDS);

  // The recipe stays usable without its thumbnail.
  return error || !data ? null : data.signedUrl;
}

/** Signs the original video on demand (the Recipe and Recreate Mode). */
export async function signOriginalVideo(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("post-videos")
    .createSignedUrl(path, MEDIA_URL_TTL_SECONDS);

  if (error) {
    throw error;
  }

  return data.signedUrl;
}

/**
 * Loads a published post's Recipe. Resolves to null when the post does not
 * exist, is not visible to the viewer, or has no Recipe.
 */
export async function fetchRecipe(postId: string): Promise<RecipeDetail | null> {
  const { data, error } = await supabase
    .from("posts")
    .select(RECIPE_COLUMNS)
    .eq("id", postId)
    .eq("is_published", true)
    .maybeSingle<RecipeRow>();

  if (error) {
    throw error;
  }

  if (!data?.recipe) {
    return null;
  }

  const steps = [...(data.recipe.steps ?? [])].sort((a, b) => a.position - b.position);
  const products = [...(data.recipe.products ?? [])]
    .sort((a, b) => a.position - b.position)
    .map(({ step_position, ...product }) => ({ ...product, stepPosition: step_position }));

  return {
    postId: data.id,
    caption: data.caption,
    difficulty: data.difficulty,
    creatorId: data.author?.id ?? null,
    creatorUsername: data.author?.username ?? null,
    posterUrl: await signPoster(data.poster_path),
    videoPath: data.video_path,
    minutes: data.recipe.estimated_minutes,
    steps,
    products,
  };
}
