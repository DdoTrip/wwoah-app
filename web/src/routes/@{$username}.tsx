import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { Lock } from "lucide-react";

import { Avatar } from "@/components/avatar";
import { LookGrid } from "@/components/look-grid";
import { MessagePage } from "@/components/message-page";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { formatCount, truncate } from "@/lib/format";
import { fetchPublicCreator, type PublicCreator } from "@/lib/public-content";
import { pageHead } from "@/lib/site";

export const Route = createFileRoute("/@{$username}")({
  loader: async ({ params }) => {
    const creator = await fetchPublicCreator({ data: params.username });

    if (!creator) {
      throw notFound();
    }

    // One address per creator, however the link was typed.
    if (creator.username !== params.username) {
      throw redirect({ to: "/@{$username}", params: { username: creator.username } });
    }

    return creator;
  },
  head: ({ loaderData: creator }) => (creator ? creatorHead(creator) : {}),
  component: CreatorPage,
  notFoundComponent: () => (
    <MessagePage
      title="No encontramos este perfil."
      text="Comprueba el nombre de usuario. Puede que haya cambiado."
    />
  ),
});

function creatorHead(creator: PublicCreator) {
  const handle = `@${creator.username}`;
  const bio = creator.isPrivate ? null : creator.bio;

  return pageHead({
    title: `${creator.displayName ? `${creator.displayName} (${handle})` : handle} | WWOAH`,
    description: truncate(bio || `Looks y tutoriales de ${handle} en WWOAH.`, 155),
    path: `/@${creator.username}`,
    type: "profile",
    noindex: creator.isPrivate,
  });
}

function CreatorPage() {
  const creator = Route.useLoaderData();
  const handle = `@${creator.username}`;

  return (
    <PageShell>
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 md:py-16">
        <div className="flex flex-col items-center text-center">
          <Avatar url={creator.avatarUrl} className="size-28" />
          <h1 className="mt-5 font-display text-3xl font-extrabold [overflow-wrap:anywhere] sm:text-4xl">
            {creator.displayName ?? handle}
          </h1>
          {creator.displayName && <p className="mt-1 text-muted-foreground">{handle}</p>}
          {!creator.isPrivate && (
            <>
              {creator.bio && (
                <p className="mt-4 max-w-lg whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">
                  {creator.bio}
                </p>
              )}
              <dl className="mt-6 flex gap-8">
                {[
                  { label: "Seguidores", value: creator.totals.followers },
                  { label: "Seguidos", value: creator.totals.following },
                  { label: "WOAHs", value: creator.totals.woahs },
                ].map((total) => (
                  <div key={total.label} className="flex flex-col-reverse">
                    <dt className="text-xs text-muted-foreground">{total.label}</dt>
                    <dd className="font-display text-xl font-bold">{formatCount(total.value)}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <Button asChild variant="hero" size="lg" className="mt-7 text-base">
            <Link to="/" hash="acceso-anticipado">
              Síguele en la app
            </Link>
          </Button>
        </div>

        {creator.isPrivate ? (
          <p className="mx-auto mt-12 flex max-w-md items-center justify-center gap-3 rounded-xl bg-muted p-6 text-center">
            <Lock className="size-5 shrink-0" aria-hidden="true" />
            Esta cuenta es privada.
          </p>
        ) : (
          <>
            <section className="mt-14" aria-labelledby="looks">
              <h2 id="looks" className="mb-6 font-display text-2xl font-bold">
                Looks
              </h2>
              {creator.tutorials.length > 0 ? (
                <LookGrid looks={creator.tutorials} />
              ) : (
                <p className="text-muted-foreground">{handle} todavía no ha publicado looks.</p>
              )}
            </section>
            {creator.results.length > 0 && (
              <section className="mt-14" aria-labelledby="results">
                <h2 id="results" className="mb-6 font-display text-2xl font-bold">
                  Recreaciones
                </h2>
                <LookGrid looks={creator.results} />
              </section>
            )}
          </>
        )}
      </div>
    </PageShell>
  );
}
