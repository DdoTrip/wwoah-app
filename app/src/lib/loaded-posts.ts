import type { FeedPost } from "@/lib/feed";
import type { FollowState } from "@/lib/follow";

/**
 * Keeps every loaded copy of a post or creator in step.
 *
 * The same post can be on screen in the feed, in a video and behind a
 * profile. A WOAH, Save, comment or follow is sent here once and each screen
 * applies it to its own copy. Nothing is stored.
 */

export type LoadedChange =
  | { type: "post"; postId: string; update: (post: FeedPost) => FeedPost }
  | { type: "follow"; creatorId: string; state: FollowState };

type Listener = (viewerId: string | null, change: LoadedChange) => void;

const listeners = new Set<Listener>();

/** `viewerId` is who made the change: other accounts must ignore it. */
export function sendLoadedChange(viewerId: string | null, change: LoadedChange): void {
  listeners.forEach((listener) => listener(viewerId, change));
}

export function subscribeToLoadedChanges(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function applyToPost(post: FeedPost, change: LoadedChange): FeedPost {
  if (change.type === "post") {
    return post.id === change.postId ? change.update(post) : post;
  }

  return post.creator.id === change.creatorId && post.creator.viewerFollow !== change.state
    ? { ...post, creator: { ...post.creator, viewerFollow: change.state } }
    : post;
}
