import { useSyncExternalStore } from "react";

/**
 * App-wide sound preference for feed videos.
 *
 * Videos start muted; once the viewer turns sound on it stays on for every
 * video until they mute again or the app restarts.
 */
let muted = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return muted;
}

export function setVideoMuted(value: boolean): void {
  if (muted === value) {
    return;
  }

  muted = value;
  listeners.forEach((listener) => listener());
}

export function useVideoMuted(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
