import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { createAnonClient } from "./supabase.anon";

export const WAITLIST_INTERESTS = ["user", "creator"] as const;
export type WaitlistInterest = (typeof WAITLIST_INTERESTS)[number];

/** Early feedback only: join_waitlist (migration 014) has the final word. */
const signupSchema = z.object({
  email: z.string().trim().max(254).email(),
  interest: z.enum(WAITLIST_INTERESTS),
  privacyVersion: z.string().min(1).max(20),
  /** Hidden field that people leave empty and simple bots fill in. */
  website: z.string().max(500),
});

export type WaitlistOutcome = "joined" | "invalid" | "busy" | "failed";

const INVALID_INPUT = "22023";
const TOO_MANY = "PT429";

/**
 * The answer is the same for a new and for a repeated email. Nothing about
 * the person is logged.
 */
export const joinWaitlist = createServerFn({ method: "POST" })
  .validator((input: unknown) => signupSchema.safeParse(input))
  .handler(async ({ data: input }): Promise<WaitlistOutcome> => {
    if (!input.success) {
      return "invalid";
    }

    const { email, interest, privacyVersion, website } = input.data;

    if (website !== "") {
      return "joined";
    }

    const { error } = await createAnonClient().rpc("join_waitlist", {
      p_email: email,
      p_interest: interest,
      p_privacy_version: privacyVersion,
    });

    if (!error) {
      return "joined";
    }

    if (error.code === INVALID_INPUT) {
      return "invalid";
    }

    if (error.code === TOO_MANY) {
      return "busy";
    }

    console.error(`join_waitlist failed: ${error.code}`);

    return "failed";
  });
