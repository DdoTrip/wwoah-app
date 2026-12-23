import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, Check, Clock3, Sparkles } from "lucide-react";

import heroImage from "@/assets/wwoah-editorial-hero.jpg";
import { AppScreens } from "@/components/app-screens";
import { PresentationVideo } from "@/components/presentation-video";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { WaitlistForm } from "@/components/waitlist-form";
import { homeCopy } from "@/content/home";
import { pageHead } from "@/lib/site";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: "WWOAH — Descubre, recrea y comparte looks",
      description:
        "Descubre looks de belleza, aprende con tutoriales claros, recréalos a tu manera y comparte tu resultado en WWOAH.",
      path: "/",
    }),
  component: HomePage,
});

function SectionLabel({
  children,
  inverse = false,
}: {
  children: React.ReactNode;
  inverse?: boolean;
}) {
  return (
    <p
      className={`mb-5 flex items-center gap-3 text-xs font-bold uppercase ${inverse ? "text-background/70" : "text-muted-foreground"}`}
    >
      <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
      {children}
    </p>
  );
}

function HomePage() {
  return (
    <div className="overflow-hidden bg-background">
      <SiteHeader overlay />
      <main id="contenido">
        <section
          id="inicio"
          className="relative flex min-h-[min(880px,100svh)] items-end bg-foreground text-hero-foreground"
        >
          <img
            src={heroImage}
            alt={homeCopy.hero.imageAlt}
            width={1440}
            height={1728}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-[58%_4%] opacity-80"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-foreground via-foreground/25 to-foreground/20"
            aria-hidden="true"
          />
          <div className="relative mx-auto w-full max-w-[90rem] px-5 pb-16 pt-36 sm:px-8 md:pb-20 lg:px-12">
            <p className="mb-5 text-sm font-bold uppercase text-primary sm:text-base">
              {homeCopy.hero.tagline}
            </p>
            <h1 className="max-w-5xl font-display font-extrabold text-[clamp(3rem,7.8vw,7.5rem)] leading-[0.92] tracking-normal">
              Descubre el look. <br />
              Recréalo. <span className="text-primary">Comparte</span>
              <br className="hidden sm:block" /> tu resultado.
            </h1>
            <div className="mt-8 flex max-w-4xl flex-col justify-between gap-8 border-t border-hero-foreground/40 pt-6 md:flex-row md:items-end">
              <p className="max-w-xl text-base leading-relaxed text-hero-foreground/85 sm:text-lg">
                {homeCopy.hero.description}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button asChild variant="hero" size="lg">
                  <a href="#acceso-anticipado">
                    {homeCopy.hero.primaryAction}
                    <ArrowDown />
                  </a>
                </Button>
                <Button asChild variant="heroOutline" size="lg">
                  <a href="#video">{homeCopy.hero.secondaryAction}</a>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section
          id="video"
          className="scroll-mt-4 bg-foreground px-5 py-20 text-background sm:px-8 lg:px-12"
        >
          {/* As wide as it can be with the heading and the whole video on screen. */}
          <div className="mx-auto max-w-[clamp(40rem,calc((100svh-15rem)*16/9),90rem)]">
            <SectionLabel inverse>{homeCopy.presentation.eyebrow}</SectionLabel>
            <h2 className="mb-10 font-display font-extrabold text-4xl leading-[0.98] tracking-normal sm:text-5xl">
              {homeCopy.presentation.title}
            </h2>
            <PresentationVideo />
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-4 px-5 py-24 sm:px-8 md:py-32 lg:px-12">
          <div className="mx-auto max-w-[90rem]">
            <SectionLabel>{homeCopy.howItWorks.eyebrow}</SectionLabel>
            <div className="grid gap-8 lg:grid-cols-[1fr_0.65fr] lg:items-end">
              <h2 className="max-w-4xl font-display font-extrabold text-5xl leading-[0.98] tracking-normal sm:text-7xl lg:text-8xl">
                {homeCopy.howItWorks.title}
              </h2>
              <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
                {homeCopy.howItWorks.description}
              </p>
            </div>
            <ol className="mt-20 grid border-t border-foreground md:grid-cols-4">
              {homeCopy.howItWorks.stages.map((stage, index) => (
                <li
                  key={stage.number}
                  className="group relative border-b border-foreground py-8 md:min-h-80 md:border-r md:px-6 md:last:border-r-0"
                >
                  <p className="text-sm font-bold text-primary">{stage.number}</p>
                  <div className="mt-12 md:mt-24">
                    <h3 className="font-display font-extrabold text-2xl">{stage.title}</h3>
                    <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
                      {stage.text}
                    </p>
                  </div>
                  {index < 3 && (
                    <ArrowRight
                      className="absolute right-5 top-8 size-5 text-muted-foreground md:hidden"
                      aria-hidden="true"
                    />
                  )}
                </li>
              ))}
            </ol>
            <div className="mt-20 md:mt-28">
              <AppScreens />
            </div>
          </div>
        </section>

        <section className="bg-foreground px-5 py-24 text-background sm:px-8 md:py-32 lg:px-12">
          <div className="mx-auto grid max-w-[90rem] gap-16 lg:grid-cols-[0.85fr_1.15fr] lg:gap-24">
            <div>
              <SectionLabel inverse>{homeCopy.recipe.eyebrow}</SectionLabel>
              <h2 className="font-display font-extrabold text-5xl leading-none sm:text-7xl">
                {homeCopy.recipe.title}
              </h2>
              <p className="mt-8 max-w-xl text-base leading-relaxed text-background/70 sm:text-lg">
                {homeCopy.recipe.description}
              </p>
            </div>
            <div className="border-t border-background/30">
              {homeCopy.recipe.items.map((item, index) => (
                <div
                  key={item}
                  className="flex items-center justify-between border-b border-background/30 py-5"
                >
                  <span className="flex items-center gap-4">
                    <span className="text-xs text-primary">0{index + 1}</span>
                    <span className="text-lg font-semibold">{item}</span>
                  </span>
                  {index === 1 ? (
                    <Clock3 className="text-primary" aria-hidden="true" />
                  ) : (
                    <Check className="text-primary" aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-24 sm:px-8 md:py-32 lg:px-12">
          <div className="mx-auto max-w-[90rem]">
            <SectionLabel>{homeCopy.recreate.eyebrow}</SectionLabel>
            <div className="grid gap-12 lg:grid-cols-2 lg:gap-24">
              <h2 className="font-display font-extrabold text-5xl leading-none sm:text-7xl">
                {homeCopy.recreate.title}
              </h2>
              <div>
                <p className="text-lg leading-relaxed">{homeCopy.recreate.description}</p>
                <p className="mt-6 border-l-2 border-primary pl-5 text-sm leading-relaxed text-muted-foreground">
                  {homeCopy.recreate.creatorNote}
                </p>
              </div>
            </div>
            <div className="mt-20 grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
              {homeCopy.recreate.flow.map((item, index) => (
                <div key={item} className="contents">
                  <div
                    className={`flex aspect-[5/2] items-center justify-center rounded-xl border p-4 text-center font-display font-extrabold text-2xl md:text-xl lg:text-2xl xl:text-3xl ${index === 2 ? "border-primary bg-primary text-primary-foreground" : "border-foreground"}`}
                  >
                    {item}
                  </div>
                  {index < 2 && (
                    <ArrowRight
                      className="mx-auto rotate-90 text-primary md:rotate-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="creadores"
          className="scroll-mt-4 bg-primary px-5 py-24 text-primary-foreground sm:px-8 md:py-32 lg:px-12"
        >
          <div className="mx-auto grid max-w-[90rem] gap-14 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-end">
            <div>
              <p className="mb-5 text-xs font-bold uppercase">{homeCopy.creators.eyebrow}</p>
              <h2 className="max-w-5xl font-display font-extrabold text-[2.6rem] leading-[0.98] sm:text-7xl 2xl:text-8xl">
                {homeCopy.creators.title}
              </h2>
            </div>
            <div>
              <p className="text-lg leading-relaxed">{homeCopy.creators.description}</p>
              <ul className="my-8 border-t border-primary-foreground/40">
                {homeCopy.creators.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-center gap-3 border-b border-primary-foreground/40 py-4 text-sm font-semibold"
                  >
                    <Sparkles className="size-4" />
                    {point}
                  </li>
                ))}
              </ul>
              <Button
                asChild
                size="lg"
                className="bg-foreground text-background hover:bg-foreground/85"
              >
                <Link to="/creators">
                  {homeCopy.creators.action}
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section
          id="acceso-anticipado"
          className="scroll-mt-4 px-5 py-24 sm:px-8 md:py-36 lg:px-12"
        >
          <div className="mx-auto max-w-5xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-foreground px-4 py-2 text-xs font-bold uppercase">
              <span className="size-2 rounded-full bg-primary" />
              {homeCopy.earlyAccess.status}
            </span>
            <h2 className="mt-8 font-display font-extrabold text-5xl leading-none sm:text-7xl">
              {homeCopy.earlyAccess.title}
            </h2>
            <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              {homeCopy.earlyAccess.description}
            </p>
            <div className="mx-auto mt-10 max-w-xl">
              <WaitlistForm />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
