import { useLocalSearchParams } from "expo-router";

import { PostScreen } from "@/components/post/post-screen";

/** A video opened from a profile, Discover, Activity or after publishing. */
export default function PostRoute() {
  const {
    postId = "",
    published,
    comments,
  } = useLocalSearchParams<{ postId: string; published?: string; comments?: string }>();

  return (
    <PostScreen
      key={postId}
      postId={postId}
      isJustPublished={published === "1"}
      opensComments={comments === "1"}
    />
  );
}
