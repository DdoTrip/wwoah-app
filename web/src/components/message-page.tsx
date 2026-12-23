import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";

type MessagePageProps = {
  title: string;
  text: string;
  /** Goes before the link to the home page. */
  children?: ReactNode;
};

/** Not found, errors and anything else that only has something to say. */
export function MessagePage({ title, text, children }: MessagePageProps) {
  return (
    <PageShell>
      <div className="mx-auto max-w-xl px-5 py-28 text-center sm:px-8 md:py-40">
        <h1 className="font-display text-4xl font-extrabold leading-tight sm:text-5xl">{title}</h1>
        <p className="mt-5 text-lg text-muted-foreground">{text}</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          {children}
          <Button asChild variant={children ? "outline" : "hero"} size="lg">
            <Link to="/">Ir al inicio</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
