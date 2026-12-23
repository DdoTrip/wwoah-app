import { Stack, useIsFocused } from "expo-router";
import { useEffect } from "react";

import { type ContentTab, setCurrentContentTab } from "@/lib/open-content";

/** Each tab's first screen, loaded under a profile or video opened by a link. */
export const unstable_settings = {
  anchor: "index",
  discover: { anchor: "discover" },
  activity: { anchor: "activity" },
  profile: { anchor: "profile" },
};

/**
 * One stack per tab. Profiles and videos are shared by all of them, so they
 * open under the bottom tabs and each tab keeps its own history.
 */
export default function ContentTabLayout({ segment }: { segment: ContentTab }) {
  const isFocused = useIsFocused();

  useEffect(() => {
    if (isFocused) {
      setCurrentContentTab(segment);
    }
  }, [isFocused, segment]);

  return <Stack screenOptions={{ headerShown: false }} />;
}
