import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { Avatar } from "@/components/avatar";
import { LookGrid } from "@/components/look-grid";
import { MessagePage } from "@/components/message-page";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { difficultyLabel, lookDetails, lookTitle, truncate } from "@/lib/format";
import { fetchPublicLook, type PublicLook } from "@/lib/public-content";
import { pageHead, SITE_URL } from "@/lib/site";

export const Route = createFileRoute("/look/$postId")({
  loader: async ({ params }) => {
    const look = await fetchPublicLook({ data: params.postId });

    if (!look) {
      throw notFound();
    }

    return look;
  },
  head: ({ loaderData: look }) => (look ? lookHead(look) : {}),
  component: LookPage,
  notFoundComponent: () => (
    <MessagePage
      title="Este look no está disponible."
      text="Puede que su creador lo haya borrado o que su cuenta sea privada."
    />
  ),
});

function lookHead(look: PublicLook) {
  const title = truncate(lookTitle(look.caption), 60);
  const by = look.author.username ? ` de @${look.author.username}` : "";
  const steps = look.recipe?.steps.length ?? 0;
  const intro =
    steps > 0
      ? `Tutorial${by} en ${steps} ${steps === 1 ? "paso" : "pasos"}.`
      : `Look${by} en WWOAH.`;
  // The first line is already the title.
  const description = truncate(`${intro} ${lookDetails(look.caption)}`, 155);
  const poster = `${SITE_URL}/media/poster/${look.id}`;

  return {
    ...pageHead({
      title: `${title} | WWOAH`,
      description,
      path: `/look/${look.id}`,
      type: "video.other",
      image: look.hasPoster ? { url: poster, alt: title } : undefined,
    }),
    // Google asks for a thumbnail, so a look without a cover is left out.
    scripts: look.hasPoster
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "VideoObject",
              name: title,
              description,
              thumbnailUrl: poster,
              uploadDate: look.createdAt,
              contentUrl: `${SITE_URL}/media/video/${look.id}`,
              // Captions are written by people: "</script>" must stay text.
            }).replace(/</g, "\\u003c"),
          },
        ]
      : [],
  };
}

function LookPage() {
  const look = Route.useLoaderData();
  const { author, recipe, original, results } = look;
  const title = lookTitle(look.caption);
  const details = lookDetails(look.caption);
  const authorName = author.username ? `@${author.username}` : author.displayName;
  const facts = [
    { label: "Tiempo", value: recipe?.minutes ? `${recipe.minutes} min` : null },
    { label: "Dificultad", value: difficultyLabel(look.difficulty) },
    { label: "Pasos", value: recipe ? String(recipe.steps.length) : null },
  ].filter((fact) => fact.value !== null);

  return (
    <PageShell>
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-14 md:py-16">
        <div className="md:sticky md:top-8 md:self-start">
          <video
            // A new look needs a new player, not the previous one's position.
            key={look.id}
            src={`/media/video/${look.id}`}
            poster={look.hasPoster ? `/media/poster/${look.id}` : undefined}
            controls
            playsInline
            preload="none"
            aria-label={`Vídeo: ${title}`}
            className="mx-auto aspect-[9/16] w-full max-w-[calc(75svh*9/16)] rounded-xl bg-foreground object-contain"
          />
        </div>

        <div className="min-w-0">
          {original && (
            <p className="mb-5 rounded-lg bg-accent px-4 py-3 text-sm">
              Resultado de{" "}
              <Link
                to="/look/$postId"
                params={{ postId: original.id }}
                className="font-semibold underline underline-offset-4"
              >
                {lookTitle(original.caption)}
              </Link>
              {original.username && ` de @${original.username}`}
            </p>
          )}
          <h1 className="font-display text-3xl font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-5xl">
            {title}
          </h1>
          {authorName && (
            <div className="mt-5 flex items-center gap-3 font-semibold">
              <Avatar url={author.avatarUrl} className="size-11" />
              {author.username ? (
                <Link
                  to="/@{$username}"
                  params={{ username: author.username }}
                  className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                >
                  {authorName}
                </Link>
              ) : (
                authorName
              )}
            </div>
          )}
          {details && (
            <p className="mt-5 whitespace-pre-line leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
              {details}
            </p>
          )}
          {look.tags.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Etiquetas">
              {look.tags.map((tag) => (
                <li key={tag} className="rounded-full bg-muted px-3 py-1">
                  #{tag}
                </li>
              ))}
            </ul>
          )}

          {facts.length > 0 && (
            <dl className="mt-8 grid grid-cols-3 gap-3">
              {facts.map((fact) => (
                <div key={fact.label} className="rounded-lg bg-muted p-4">
                  <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                  <dd className="mt-1 font-display font-semibold">{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-8">
            <Button asChild variant="hero" size="lg" className="w-full text-base sm:w-auto">
              <Link to="/" hash="acceso-anticipado">
                Recrea este look
                <ArrowRight />
              </Link>
            </Button>
            <p className="mt-3 text-sm text-muted-foreground">
              Recreate está en la app de WWOAH. Únete a la lista para el acceso anticipado.
            </p>
          </div>

          {recipe && (
            <section className="mt-14" aria-labelledby="recipe">
              <h2 id="recipe" className="font-display text-2xl font-bold">
                Tutorial
              </h2>
              <ol className="mt-6 space-y-7">
                {recipe.steps.map((step, index) => (
                  <li key={step.position} className="flex gap-4">
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-semibold"
                      aria-hidden="true"
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0 pt-1 [overflow-wrap:anywhere]">
                      {step.title && (
                        <h3 className="font-display font-semibold leading-snug">{step.title}</h3>
                      )}
                      <p className="mt-1 whitespace-pre-line leading-relaxed text-muted-foreground">
                        {step.instruction}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              {recipe.products.length > 0 && (
                <>
                  <h3 className="mt-10 font-display text-lg font-bold">Productos</h3>
                  <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
                    {recipe.products.map((product) => (
                      <li key={product.position} className="py-3 [overflow-wrap:anywhere]">
                        <span className="font-semibold">{product.brand}</span> {product.name}
                        {product.shade && (
                          <span className="text-muted-foreground"> · {product.shade}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
        </div>
      </div>

      {results.length > 0 && (
        <section
          className="mx-auto max-w-6xl border-t border-border px-5 py-12 sm:px-8 md:py-16"
          aria-labelledby="results"
        >
          <h2 id="results" className="mb-7 font-display text-2xl font-bold">
            Resultados de la comunidad
          </h2>
          <LookGrid looks={results} showAuthor />
        </section>
      )}
    </PageShell>
  );
}
