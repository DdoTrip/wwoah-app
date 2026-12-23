import { useLocalSearchParams } from "expo-router";

import { PostScreen } from "@/components/post/post-screen";

/** A published Result opened from a Recipe: over it, so Back returns to it. */
export default function ResultOverRecipeScreen() {
  const { postId = "" } = useLocalSearchParams<{ postId: string }>();

  return <PostScreen key={postId} postId={postId} overRecipe />;
}
