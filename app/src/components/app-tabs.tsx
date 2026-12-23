import { Ionicons } from "@expo/vector-icons";
import { Tabs, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState, type ColorValue, Platform, useColorScheme } from "react-native";

import { BrandColors, Colors, FontFamily } from "@/constants/theme";
import { refreshUnreadActivity, useUnreadActivity } from "@/lib/activity";
import { useAuth } from "@/providers/auth-context";

type TabIconName =
  | "home"
  | "home-outline"
  | "search"
  | "search-outline"
  | "add-circle"
  | "add-circle-outline"
  | "notifications"
  | "notifications-outline"
  | "person"
  | "person-outline";

type TabIconProps = {
  color: ColorValue;
  focused: boolean;
  active: TabIconName;
  inactive: TabIconName;
};

function TabIcon({ color, focused, active, inactive }: TabIconProps) {
  return <Ionicons name={focused ? active : inactive} size={24} color={color} />;
}

/**
 * Screen reader label for a tab.
 *
 * Android has no default label, so TalkBack merges the icon glyph with the
 * title and reads ", Home". iOS keeps the navigator default ("Home, tab, 1 of 5").
 */
function tabAccessibilityLabel(title: string): string | undefined {
  return Platform.OS === "android" ? title : undefined;
}

/**
 * Whether the visible tab shows video: the Home feed or a video opened in any
 * tab. While a modal covers the tabs it keeps the last answer, so the bar does
 * not change color under it.
 */
function useIsVideoVisible(): boolean {
  const segments = useSegments() as string[];
  const isOverTabs = segments[0] !== "(tabs)";
  const isVideo = (segments[1] === "(home)" && segments.length === 2) || segments[2] === "post";
  const [last, setLast] = useState(isVideo);

  if (!isOverTabs && last !== isVideo) {
    setLast(isVideo);
  }

  return isOverTabs ? last : isVideo;
}

/** Counts again when the app opens, the account changes or the tab changes. */
function useActivityBadge(): string | undefined {
  const { user } = useAuth();
  const viewerId = user?.id ?? null;
  const tab = (useSegments() as string[])[1];
  const count = useUnreadActivity(viewerId);

  useEffect(() => {
    void refreshUnreadActivity(viewerId);
  }, [viewerId, tab]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshUnreadActivity(viewerId);
      }
    });

    return () => subscription.remove();
  }, [viewerId]);

  if (count === 0) {
    return undefined;
  }

  return count > 9 ? "9+" : String(count);
}

export default function AppTabs() {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const isVideoVisible = useIsVideoVisible();
  const activityBadge = useActivityBadge();
  // Video is always dark, so the bar under it is too, in both system modes.
  const colors = isVideoVisible || colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: {
          fontFamily: FontFamily.meta,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="(home)"
        options={{
          title: t("common.tabs.home"),
          tabBarAccessibilityLabel: tabAccessibilityLabel(t("common.tabs.home")),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} active="home" inactive="home-outline" />
          ),
        }}
      />

      <Tabs.Screen
        name="(discover)"
        options={{
          title: t("common.tabs.discover"),
          tabBarAccessibilityLabel: tabAccessibilityLabel(t("common.tabs.discover")),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} active="search" inactive="search-outline" />
          ),
        }}
      />

      <Tabs.Screen
        name="create"
        options={{
          title: t("common.tabs.create"),
          tabBarAccessibilityLabel: tabAccessibilityLabel(t("common.tabs.create")),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              color={color}
              focused={focused}
              active="add-circle"
              inactive="add-circle-outline"
            />
          ),
        }}
      />

      <Tabs.Screen
        name="(activity)"
        options={{
          title: t("common.tabs.activity"),
          tabBarAccessibilityLabel: tabAccessibilityLabel(
            activityBadge
              ? t("common.tabs.activityNew", { unread: activityBadge })
              : t("common.tabs.activity"),
          ),
          tabBarBadge: activityBadge,
          tabBarBadgeStyle: {
            // Inside the bar: the default sits on its top border.
            top: -2,
            backgroundColor: BrandColors.accent.primary,
            color: BrandColors.text.primary,
            fontFamily: FontFamily.meta,
            fontSize: 11,
          },
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              color={color}
              focused={focused}
              active="notifications"
              inactive="notifications-outline"
            />
          ),
        }}
      />

      <Tabs.Screen
        name="(profile)"
        options={{
          title: t("common.tabs.profile"),
          tabBarAccessibilityLabel: tabAccessibilityLabel(t("common.tabs.profile")),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} active="person" inactive="person-outline" />
          ),
        }}
      />
    </Tabs>
  );
}
