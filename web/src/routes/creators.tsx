import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, Check } from "lucide-react";

import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { WaitlistForm } from "@/components/waitlist-form";
import { creatorsCopy as copy } from "@/content/creators";
import { pageHead } from "@/lib/site";

export const Route = createFileRoute("/creators")({
  head: () => pageHead({ ...copy.seo, path: "/creators" }),
  component: CreatorsPage,
});

function CreatorsPage() {
  return (
    <PageShell>
      <section className="bg-foreground px-5 pb-20 pt-16 text-background sm:px-8 md:pb-28 md:pt-24 lg:px-12">
        <div className="mx-auto max-w-[90rem]">
          <p className="text-sm font-bold uppercase text-primary">{copy.hero.eyebrow}</p>
          <h1 className="mt-5 max-w-4xl font-display text-5xl font-extrabold leading-none sm:text-7xl lg:text-8xl">
            {copy.hero.title}
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-background/80">
            {copy.hero.description}
          </p>
          <Button asChild variant="hero" size="lg" className="mt-9 text-base">
            <a href="#unete">
              {copy.hero.action}
              <ArrowDown />
            </a>
          </Button>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8 md:py-28 lg:px-12" aria-labelledby="steps">
        <div className="mx-auto max-w-[90rem]">
          <h2 id="steps" className="font-display text-4xl font-extrabold sm:text-5xl">
            {copy.steps.title}
          </h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {copy.steps.items.map((step, index) => (
              <li key={step.title} className="border-t border-foreground pt-6">
                <p className="text-sm font-bold" aria-hidden="true">
                  0{index + 1}
                </p>
                <h3 className="mt-6 font-display text-2xl font-bold">{step.title}</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-muted px-5 py-20 sm:px-8 md:py-28 lg:px-12">
        <div className="mx-auto grid max-w-[90rem] gap-14 lg:grid-cols-2 lg:gap-24">
          <div>
            <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{copy.offer.title}</h2>
            <ul className="mt-8 space-y-4">
              {copy.offer.items.map((item) => (
                <li key={item} className="flex items-start gap-3 text-lg">
                  <Check className="mt-1 size-5 shrink-0" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-3xl font-extrabold sm:text-4xl">
              {copy.audience.title}
            </h2>
            <ul className="mt-8 divide-y divide-border border-y border-border">
              {copy.audience.items.map((item) => (
                <li key={item} className="py-4 text-lg">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="unete" className="scroll-mt-4 px-5 py-20 sm:px-8 md:py-28">
        <div className="mx-auto max-w-xl">
          <h2 className="text-center font-display text-4xl font-extrabold sm:text-5xl">
            {copy.form.title}
          </h2>
          <p className="mt-5 text-center text-lg text-muted-foreground">{copy.form.description}</p>
          <div className="mt-10">
            <WaitlistForm defaultInterest="creator" />
          </div>
        </div>
      </section>
    </PageShell>
  );
}
