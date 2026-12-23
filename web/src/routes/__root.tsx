import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useLocation,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import interFont from "../assets/fonts/inter-latin.woff2?url";
import poppinsFont from "../assets/fonts/poppins-800-latin.woff2?url";
import { MessagePage } from "../components/message-page";
import { Button } from "../components/ui/button";
import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <MessagePage
      title="Esta página no existe."
      text="Puede que el enlace esté mal escrito o que la hayamos movido."
    />
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessagePage
      title="No hemos podido cargar la página."
      text="Comprueba tu conexión e inténtalo de nuevo."
    >
      <Button
        variant="hero"
        size="lg"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Reintentar
      </Button>
    </MessagePage>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "WWOAH" },
      { name: "author", content: "WWOAH" },
      { name: "theme-color", content: "#0B0B0B" },
      { property: "og:site_name", content: "WWOAH" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      // The two fonts at the top of every page.
      ...[interFont, poppinsFont].map((href) => ({
        rel: "preload",
        href,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
      })),
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", href: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const isEnglish = useLocation({ select: ({ pathname }) => pathname.startsWith("/en/") });

  return (
    <html lang={isEnglish ? "en" : "es"}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
