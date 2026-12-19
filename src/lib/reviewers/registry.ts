import type { ReviewerCategory, ReviewerStatus } from "../security/types";
import type { SecurityReviewer } from "./base";
import { OllamaReviewer } from "./ollama";

// ============================================================================
// MIT core: local (free) reviewers.
//
// Cloud reviewer adapters (Claude, Codex, Gemini, OpenRouter,
// OpenAI-compatible) run in the hosted FinishOps Pro service and are not part
// of this open-source repository. If you want to connect your own model,
// you can add a SecurityReviewer with `registerReviewer`.
// ============================================================================

export interface RegisteredReviewer {
  reviewer: SecurityReviewer;
  status: ReviewerStatus;
}

let registry: Map<string, RegisteredReviewer> | null = null;

function getRegistry(): Map<string, RegisteredReviewer> {
  if (!registry) {
    registry = new Map();
    registerReviewer(new OllamaReviewer());
  }
  return registry;
}

/** Add your own reviewer (e.g. an adapter connecting to your own API). */
export function registerReviewer(reviewer: SecurityReviewer): void {
  getRegistry().set(reviewer.name, { reviewer, status: "enabled" });
}

export function getReviewers(): RegisteredReviewer[] {
  return Array.from(getRegistry().values());
}

export function getReviewer(name: string): RegisteredReviewer | undefined {
  return getRegistry().get(name);
}

export function setReviewerStatus(name: string, status: ReviewerStatus): void {
  const reg = getRegistry();
  const entry = reg.get(name);
  if (entry) entry.status = status;
}

export async function getAvailableReviewers(): Promise<RegisteredReviewer[]> {
  const all = getReviewers();

  const checks = await Promise.allSettled(
    all.map(async (r) => {
      if (r.status === "disabled") return null;
      try {
        const ok = await r.reviewer.isAvailable();
        return ok ? r : null;
      } catch {
        r.status = "unavailable";
        return null;
      }
    }),
  );

  return checks
    .filter((c): c is PromiseFulfilledResult<RegisteredReviewer | null> => c.status === "fulfilled")
    .map((c) => c.value)
    .filter((r): r is RegisteredReviewer => r !== null);
}

export function listReviewerStatus(): {
  name: string;
  label: string;
  category: ReviewerCategory;
  status: ReviewerStatus;
}[] {
  return getAllReviewerNames()
    .map((name) => getReviewer(name))
    .filter((r): r is RegisteredReviewer => Boolean(r))
    .map((r) => ({
      name: r.reviewer.name,
      label: r.reviewer.label,
      category: r.reviewer.category,
      status: r.status,
    }));
}

export function getAllReviewerNames(): string[] {
  return Array.from(getRegistry().keys());
}
