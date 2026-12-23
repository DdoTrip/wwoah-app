import "expo-sqlite/localStorage/install";

import { createId, type PickedVideo } from "@/lib/create-post";

/**
 * The Result a person is preparing, kept on the phone until it is published:
 * a failed upload or a closed app never loses the video nor the text.
 *
 * Only the video's location is stored. The file stays in the app's cache, so
 * the system may clear it; the composer then asks for the video again.
 */
export type ResultDraft = {
  /** Id of the post to create. It changes with the video, never on a retry. */
  postId: string;
  video: PickedVideo | null;
  caption: string;
};

export function emptyResultDraft(): ResultDraft {
  return { postId: createId(), video: null, caption: "" };
}

function storageKey(viewerId: string, originalPostId: string): string {
  return `wwoah-result-draft:${viewerId}:${originalPostId}`;
}

export function readResultDraft(viewerId: string, originalPostId: string): ResultDraft {
  const stored = localStorage.getItem(storageKey(viewerId, originalPostId));

  if (!stored) {
    return emptyResultDraft();
  }

  try {
    return { ...emptyResultDraft(), ...(JSON.parse(stored) as Partial<ResultDraft>) };
  } catch {
    return emptyResultDraft();
  }
}

export function writeResultDraft(
  viewerId: string,
  originalPostId: string,
  draft: ResultDraft,
): void {
  localStorage.setItem(storageKey(viewerId, originalPostId), JSON.stringify(draft));
}

export function clearResultDraft(viewerId: string, originalPostId: string): void {
  localStorage.removeItem(storageKey(viewerId, originalPostId));
}
