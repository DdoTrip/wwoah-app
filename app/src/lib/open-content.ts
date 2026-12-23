import type { Href, useRouter } from "expo-router";

export type Router = ReturnType<typeof useRouter>;

/**
 * Profiles and videos open inside the current tab, so the bottom tabs stay
 * visible and Back returns to where the viewer was. The routes exist once per
 * tab (see `(tabs)/(home,discover,activity,profile)`), so every link names
 * its tab: a bare "/post/1" opened from a modal would pick another one.
 */

export type ContentTab = "(home)" | "(discover)" | "(activity)" | "(profile)";

let currentTab: ContentTab = "(home)";

/** Called by each tab's stack when it gains focus. */
export function setCurrentContentTab(tab: ContentTab): void {
  currentTab = tab;
}

type OpenOptions = {
  /** The caller is a modal over the tabs (Recipe, Recreate...): close it first. */
  overTabs?: boolean;
};

function open(router: Router, href: Href, { overTabs = false }: OpenOptions): void {
  if (overTabs && router.canDismiss()) {
    router.dismissAll();
  }

  router.push(href);
}

export function openPost(
  router: Router,
  postId: string,
  {
    published = false,
    comments = false,
    ...options
  }: OpenOptions & {
    /** The viewer has just published this Result. */
    published?: boolean;
    /** Open its comments too, e.g. from Activity. */
    comments?: boolean;
  } = {},
): void {
  open(
    router,
    {
      pathname: `/(tabs)/${currentTab}/post/[postId]`,
      params: {
        postId,
        ...(published ? { published: "1" } : {}),
        ...(comments ? { comments: "1" } : {}),
      },
    } as Href,
    options,
  );
}

export function openProfile(router: Router, userId: string, options: OpenOptions = {}): void {
  open(
    router,
    { pathname: `/(tabs)/${currentTab}/user/[userId]`, params: { userId } } as Href,
    options,
  );
}
