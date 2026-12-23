import "expo-sqlite/localStorage/install";

/**
 * A step the server has not confirmed yet, kept on the phone so closing the
 * app without connection does not lose it. Removed once the server has it.
 */

function storageKey(viewerId: string, postId: string): string {
  return `wwoah-recreate-step:${viewerId}:${postId}`;
}

export function readPendingStep(viewerId: string, postId: string): number | null {
  const step = Number(localStorage.getItem(storageKey(viewerId, postId)));

  return Number.isInteger(step) && step >= 1 ? step : null;
}

export function writePendingStep(viewerId: string, postId: string, step: number): void {
  localStorage.setItem(storageKey(viewerId, postId), String(step));
}

export function clearPendingStep(viewerId: string, postId: string): void {
  localStorage.removeItem(storageKey(viewerId, postId));
}
