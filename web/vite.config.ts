import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  css: { transformer: "lightningcss" },
  resolve: {
    tsconfigPaths: true,
    // A second copy of either library breaks hooks and the query cache.
    dedupe: ["react", "react-dom", "@tanstack/react-query", "@tanstack/query-core"],
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      // src/server.ts wraps the default entry to render our own error page.
      server: { entry: "server" },
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
    }),
    // Nitro only packages the production server. Cloudflare is the default
    // target; NITRO_PRESET selects another host without code changes.
    command === "build" &&
      nitro({
        defaultPreset: "cloudflare-module",
        // Fixed, so the Workers runtime does not change with the build day.
        compatibilityDate: "2026-10-01",
        cloudflare: { wrangler: { name: "wwoah-web" } },
        routeRules: {
          "/**": {
            headers: {
              "strict-transport-security": "max-age=31536000",
              "x-content-type-options": "nosniff",
              "x-frame-options": "DENY",
              "referrer-policy": "strict-origin-when-cross-origin",
              "permissions-policy": "camera=(), microphone=(), geolocation=()",
            },
          },
        },
      }),
    viteReact(),
  ],
  server: { port: 8080 },
}));
