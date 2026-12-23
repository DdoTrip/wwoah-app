import { useSyncExternalStore } from "react";

/** The answer to "Can we collect usage data?". Null until the person answers. */
export type UsageConsent = "granted" | "denied" | null;

const STORAGE_KEY = "wwoah-usage-consent";
const listeners = new Set<() => void>();

function parse(value: string | null): UsageConsent {
  return value === "granted" || value === "denied" ? value : null;
}

let consent = parse(localStorage.getItem(STORAGE_KEY));

export function readUsageConsent(): UsageConsent {
  return consent;
}

export function saveUsageConsent(answer: "granted" | "denied"): void {
  consent = answer;
  localStorage.setItem(STORAGE_KEY, answer);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function useUsageConsent(): UsageConsent {
  return useSyncExternalStore(subscribe, readUsageConsent, readUsageConsent);
}
