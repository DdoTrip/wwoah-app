import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";

import { AuthSessionProvider } from "./lib/auth-session";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Around the router and not inside the root route: the root error page
    // replaces that route, and its header still needs the session.
    Wrap: AuthSessionProvider,
  });

  return router;
};
