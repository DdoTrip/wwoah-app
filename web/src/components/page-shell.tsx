import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import type { SiteLanguage } from "@/content/site-shell";

/** Every page except the home, whose header sits over its hero. */
export function PageShell({
  language = "es",
  children,
}: {
  language?: SiteLanguage;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader language={language} />
      <main id="contenido" className="flex-1">
        {children}
      </main>
      <SiteFooter language={language} />
    </div>
  );
}
