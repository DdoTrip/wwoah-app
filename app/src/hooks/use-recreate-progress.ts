import { useCallback, useEffect, useRef, useState } from "react";

import { useAppActive } from "@/hooks/use-app-active";
import { useConnectivity } from "@/hooks/use-connectivity";
import { track } from "@/lib/analytics";
import { classifyRequestFailure, type RequestFailure } from "@/lib/network";
import { clearPendingStep, readPendingStep, writePendingStep } from "@/lib/recreate-pending";
import { setAttempts } from "@/lib/recreate-store";
import { completeAttempt, type RecreateAttempt, saveStep } from "@/lib/recreations";

/** "unsaved": only on this phone for now; it is sent again later. */
export type SaveStatus = "saved" | "saving" | "unsaved";

const RETRY_MS = 10_000;

type Options = {
  viewerId: string;
  postId: string;
  stepCount: number;
  /** The attempt as it was when the screen loaded. */
  initial: RecreateAttempt;
};

function clampStep(step: number, stepCount: number): number {
  return Math.min(Math.max(step, 1), stepCount);
}

/**
 * Progress of one attempt. Moving between steps never waits for the network:
 * the step is kept on the phone at once and sent in the background, one
 * request at a time, always with the latest step.
 */
export function useRecreateProgress({ viewerId, postId, stepCount, initial }: Options) {
  const [step, setStep] = useState(() =>
    // A step this phone could not save is newer than what the server has.
    clampStep(readPendingStep(viewerId, postId) ?? initial.currentStep, stepCount),
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [isFinishing, setIsFinishing] = useState(false);
  const [finishFailure, setFinishFailure] = useState<RequestFailure | null>(null);

  const desired = useRef(step);
  const confirmed = useRef(initial.currentStep);
  const isSending = useRef(false);
  const isDone = useRef(false);
  const connectivity = useConnectivity();
  const isAppActive = useAppActive();

  const flush = useCallback(async () => {
    if (isSending.current || isDone.current || desired.current === confirmed.current) {
      return;
    }

    isSending.current = true;
    // A background retry keeps saying "unsaved" until it works.
    setSaveStatus((status) => (status === "unsaved" ? status : "saving"));

    try {
      while (desired.current !== confirmed.current && !isDone.current) {
        const target = desired.current;
        const saved = await saveStep(viewerId, postId, target);

        confirmed.current = target;

        if (isDone.current) {
          break;
        }

        // Already finished on another device: nothing left to save here.
        isDone.current = saved.isCompleted;

        if (saved.isCompleted || desired.current === target) {
          setAttempts(viewerId, [[postId, saved]]);
        }
      }

      clearPendingStep(viewerId, postId);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("unsaved");
    } finally {
      isSending.current = false;
    }
  }, [viewerId, postId]);

  // Sends a step left over from an earlier visit, or when the app comes back.
  useEffect(() => {
    if (isAppActive) {
      void flush();
    }
  }, [isAppActive, flush]);

  useEffect(() => {
    if (!isAppActive || saveStatus !== "unsaved") {
      return;
    }

    const timer = setInterval(() => void flush(), RETRY_MS);

    return () => clearInterval(timer);
  }, [isAppActive, saveStatus, flush]);

  useEffect(() => {
    if (connectivity === "online") {
      void flush();
    }
  }, [connectivity, flush]);

  const goTo = useCallback(
    (next: number) => {
      const target = clampStep(next, stepCount);

      desired.current = target;
      setStep(target);
      setFinishFailure(null);
      writePendingStep(viewerId, postId, target);
      setAttempts(viewerId, [
        [postId, { isCompleted: false, currentStep: target, resultPostId: null }],
      ]);
      void flush();
    },
    [viewerId, postId, stepCount, flush],
  );

  /** Completing needs the server: it is what makes the attempt count. */
  const finish = useCallback(async () => {
    setIsFinishing(true);
    setFinishFailure(null);

    try {
      const completed = await completeAttempt(viewerId, postId);

      isDone.current = true;
      clearPendingStep(viewerId, postId);
      track("recreate_completed", { post_id: postId });
      setAttempts(viewerId, [[postId, completed]]);
    } catch (error) {
      setFinishFailure(classifyRequestFailure(error));
    } finally {
      setIsFinishing(false);
    }
  }, [viewerId, postId]);

  useEffect(() => {
    track("recipe_step_viewed", { post_id: postId, step, step_count: stepCount });
  }, [postId, step, stepCount]);

  // Leaving half way. The attempt is kept, so it can be resumed later.
  useEffect(
    () => () => {
      if (!isDone.current) {
        track("recreate_abandoned", {
          post_id: postId,
          step: desired.current,
          step_count: stepCount,
        });
      }
    },
    [postId, stepCount],
  );

  return { step, saveStatus, goTo, finish, isFinishing, finishFailure };
}
