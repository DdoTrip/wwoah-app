import { supabase } from "@/lib/supabase";

/**
 * Writing a WOAH Recipe (Create).
 *
 * The database is the authority: save_recipe (migration 009) checks the
 * author, the shape and every limit, and saves minutes, difficulty, steps
 * and products in one transaction. The limits here mirror it only to give
 * early, friendly feedback.
 */

/** Keep aligned with migration 009. */
export const RECIPE_LIMITS = {
  maxMinutes: 240,
  maxSteps: 20,
  maxStepTitle: 60,
  maxInstruction: 500,
  maxProducts: 15,
  maxBrand: 60,
  maxProductName: 80,
  maxShade: 40,
} as const;

/** Keep aligned with posts_difficulty_range and lib/format.ts. */
export const DIFFICULTY_LEVELS = [1, 2, 3, 4, 5] as const;
export type Difficulty = (typeof DIFFICULTY_LEVELS)[number];

export type StepDraft = { key: string; title: string; instruction: string };
export type ProductDraft = {
  key: string;
  brand: string;
  name: string;
  shade: string;
  /** Key of the step it is used in, if any. */
  stepKey: string | null;
};

/** Editable Recipe state; text fields stay raw until saving. */
export type RecipeDraft = {
  minutes: string;
  steps: StepDraft[];
  products: ProductDraft[];
};

export type RecipeIssue =
  | "no_steps"
  | "minutes"
  | "step_too_long"
  | "product_incomplete"
  | "too_many_steps"
  | "too_many_products";

/** What save_recipe receives. */
export type RecipePayload = {
  minutes: number | null;
  steps: { title: string | null; instruction: string }[];
  products: { brand: string; name: string; shade: string | null; step: number | null }[];
};

let nextKey = 0;

/** Stable list keys for React; never sent to the server. */
function draftKey(): string {
  nextKey += 1;
  return `draft-${nextKey}`;
}

export function emptyStep(): StepDraft {
  return { key: draftKey(), title: "", instruction: "" };
}

export function emptyProduct(): ProductDraft {
  return { key: draftKey(), brand: "", name: "", shade: "", stepKey: null };
}

export function emptyRecipe(): RecipeDraft {
  return { minutes: "", steps: [emptyStep()], products: [] };
}

function parseMinutes(input: string): number | null | "invalid" {
  const value = input.trim();

  if (value.length === 0) {
    return null;
  }

  if (!/^\d+$/.test(value)) {
    return "invalid";
  }

  const minutes = Number(value);

  return minutes >= 1 && minutes <= RECIPE_LIMITS.maxMinutes ? minutes : "invalid";
}

/**
 * Turns the draft into what save_recipe expects. Rows left completely
 * blank are ignored, so an extra empty step or product never blocks
 * publishing; a half-filled product does.
 */
export function buildRecipePayload(
  draft: RecipeDraft,
): { ok: true; payload: RecipePayload } | { ok: false; issue: RecipeIssue } {
  const minutes = parseMinutes(draft.minutes);

  if (minutes === "invalid") {
    return { ok: false, issue: "minutes" };
  }

  const steps = draft.steps
    .map((step) => ({
      key: step.key,
      title: step.title.trim(),
      instruction: step.instruction.trim(),
    }))
    .filter((step) => step.title.length > 0 || step.instruction.length > 0);

  if (steps.length === 0 || steps.some((step) => step.instruction.length === 0)) {
    return { ok: false, issue: "no_steps" };
  }

  if (steps.length > RECIPE_LIMITS.maxSteps) {
    return { ok: false, issue: "too_many_steps" };
  }

  if (
    steps.some(
      (step) =>
        step.title.length > RECIPE_LIMITS.maxStepTitle ||
        step.instruction.length > RECIPE_LIMITS.maxInstruction,
    )
  ) {
    return { ok: false, issue: "step_too_long" };
  }

  const products = draft.products
    .map((product) => ({
      brand: product.brand.trim(),
      name: product.name.trim(),
      shade: product.shade.trim(),
      stepKey: product.stepKey,
    }))
    .filter((product) => product.brand || product.name || product.shade);

  if (products.length > RECIPE_LIMITS.maxProducts) {
    return { ok: false, issue: "too_many_products" };
  }

  if (
    products.some(
      (product) =>
        !product.brand ||
        !product.name ||
        product.brand.length > RECIPE_LIMITS.maxBrand ||
        product.name.length > RECIPE_LIMITS.maxProductName ||
        product.shade.length > RECIPE_LIMITS.maxShade,
    )
  ) {
    return { ok: false, issue: "product_incomplete" };
  }

  // Positions come from the steps that are saved: blank rows do not count.
  const stepPositions = new Map(steps.map((step, index) => [step.key, index + 1]));

  return {
    ok: true,
    payload: {
      minutes,
      steps: steps.map((step) => ({
        title: step.title.length > 0 ? step.title : null,
        instruction: step.instruction,
      })),
      products: products.map((product) => ({
        brand: product.brand,
        name: product.name,
        shade: product.shade.length > 0 ? product.shade : null,
        step: product.stepKey ? (stepPositions.get(product.stepKey) ?? null) : null,
      })),
    },
  };
}

/** Saves (or replaces) the Recipe of one of the signed-in user's posts. */
export async function saveRecipe(
  postId: string,
  difficulty: Difficulty | null,
  payload: RecipePayload,
): Promise<void> {
  const { error } = await supabase.rpc("save_recipe", {
    p_post_id: postId,
    p_estimated_minutes: payload.minutes,
    p_difficulty: difficulty,
    p_steps: payload.steps,
    p_products: payload.products,
  });

  if (error) {
    throw error;
  }
}
