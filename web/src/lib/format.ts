const DIFFICULTY_LABELS: Record<number, string> = {
  1: "Básica",
  2: "Fácil",
  3: "Media",
  4: "Avanzada",
  5: "Experta",
};

/** Human label for the 1–5 difficulty stored on posts, with the words of the app. */
export function difficultyLabel(difficulty: number | null): string | null {
  return difficulty === null ? null : (DIFFICULTY_LABELS[difficulty] ?? null);
}

const compactNumber = new Intl.NumberFormat("es", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCount(value: number): string {
  return compactNumber.format(value);
}

/** First line of a caption, used as a short look title. */
export function lookTitle(caption: string | null, fallback = "Look sin título"): string {
  return caption?.trim().split("\n")[0]?.trim() || fallback;
}

/** The caption without the line used as title. */
export function lookDetails(caption: string | null): string {
  return caption?.trim().split("\n").slice(1).join("\n").trim() ?? "";
}

/** Cuts at a word, for search results and sharing previews. */
export function truncate(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, " ").trim();

  if (clean.length <= maxLength) {
    return clean;
  }

  const cut = clean.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");

  return `${cut.slice(0, lastSpace > maxLength / 2 ? lastSpace : undefined)}…`;
}
