import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { isWaitlistOpen, legal } from "@/content/legal";
import { waitlistCopy as copy } from "@/content/waitlist";
import { joinWaitlist, WAITLIST_INTERESTS, type WaitlistInterest } from "@/lib/waitlist";

type FormError = { field: "email" | "consent" | "form"; message: string };

export function WaitlistForm({ defaultInterest = "user" }: { defaultInterest?: WaitlistInterest }) {
  const id = useId();
  const [interest, setInterest] = useState<WaitlistInterest>(defaultInterest);
  const [error, setError] = useState<FormError | null>(null);
  const [status, setStatus] = useState<"idle" | "submitting" | "joined">("idle");
  const [isReady, setIsReady] = useState(false);
  const successRef = useRef<HTMLDivElement>(null);

  // Before React takes over, sending the form would reload the page and lose the email.
  useEffect(() => setIsReady(true), []);

  useEffect(() => {
    if (status === "joined") {
      successRef.current?.focus();
    }
  }, [status]);

  if (!isWaitlistOpen) {
    return (
      <p className="border-y border-border py-5 text-center text-sm text-muted-foreground">
        {copy.closed}
      </p>
    );
  }

  if (status === "joined") {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        className="rounded-xl bg-accent p-8 text-center text-accent-foreground outline-none"
      >
        <Check className="mx-auto size-8" aria-hidden="true" />
        <p className="mt-4 font-display text-2xl font-bold">{copy.success.title}</p>
        <p className="mt-2">{copy.success.text}</p>
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (status === "submitting") {
      return;
    }

    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();

    const fail = (field: FormError["field"], message: string) => {
      setStatus("idle");
      setError({ field, message });

      if (field !== "form") {
        form.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus();
      }
    };

    // The browser accepts "name@host"; the server asks for a full domain.
    if (!form.querySelector<HTMLInputElement>('[name="email"]')?.validity.valid) {
      fail("email", copy.errors.email);
      return;
    }

    if (data.get("consent") !== "on") {
      fail("consent", copy.errors.consent);
      return;
    }

    setError(null);
    setStatus("submitting");

    try {
      const outcome = await joinWaitlist({
        data: {
          email,
          interest,
          privacyVersion: legal.privacyVersion,
          website: String(data.get("website") ?? ""),
        },
      });

      if (outcome === "joined") {
        setStatus("joined");
      } else if (outcome === "invalid") {
        fail("email", copy.errors.email);
      } else {
        fail("form", copy.errors[outcome]);
      }
    } catch {
      fail("form", copy.errors.failed);
    }
  }

  const errorId = `${id}-error`;
  const describedBy = (field: FormError["field"]) =>
    error?.field === field ? { "aria-invalid": true, "aria-describedby": errorId } : {};

  return (
    <form
      onSubmit={(event) => void submit(event)}
      // Without JavaScript the email must never end up in the address bar.
      method="post"
      noValidate
      className="space-y-6 text-left"
    >
      <div>
        <label htmlFor={`${id}-email`} className="text-sm font-semibold">
          {copy.emailLabel}
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          required
          placeholder={copy.emailPlaceholder}
          {...describedBy("email")}
          className="mt-2 h-14 w-full rounded-lg border border-foreground bg-background px-4 text-base placeholder:text-muted-foreground/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-invalid:border-destructive"
        />
      </div>

      <fieldset>
        <legend className="text-sm font-semibold">{copy.interestLabel}</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {WAITLIST_INTERESTS.map((value) => (
            <label
              key={value}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm font-medium has-checked:border-foreground has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2"
            >
              <input
                type="radio"
                name="interest"
                value={value}
                checked={interest === value}
                onChange={() => setInterest(value)}
                className="size-4 shrink-0 accent-foreground outline-none"
              />
              {copy.interests[value]}
            </label>
          ))}
        </div>
      </fieldset>

      {/* Bots only: out of sight, out of the tab order and ignored by readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex items-start gap-3 text-sm leading-relaxed">
        <input
          id={`${id}-consent`}
          name="consent"
          type="checkbox"
          required
          {...describedBy("consent")}
          className="mt-0.5 size-5 shrink-0 accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <label htmlFor={`${id}-consent`}>
          {copy.consentStart}
          {/* A new tab keeps what the person already wrote. */}
          <Link
            to="/privacy"
            target="_blank"
            className="font-semibold underline underline-offset-4"
          >
            {copy.consentLink}
          </Link>
          {copy.consentEnd}
        </label>
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-sm font-semibold text-destructive">
          {error.message}
        </p>
      )}

      <Button
        type="submit"
        variant="hero"
        size="lg"
        className="w-full text-base"
        disabled={!isReady || status === "submitting"}
      >
        {status === "submitting" ? copy.submitting : copy.submit}
      </Button>

      <p className="text-xs leading-relaxed text-muted-foreground">
        <strong>{copy.summary.controller}:</strong> {legal.name}{" "}
        <strong>{copy.summary.purpose}:</strong> {copy.summary.purposeText}{" "}
        <strong>{copy.summary.rights}:</strong> {copy.summary.rightsText} {legal.contactEmail}.
      </p>
    </form>
  );
}
