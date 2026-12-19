import { describe, it, expect } from "vitest";
import {
  getAllReviewerNames,
  getReviewers,
  listReviewerStatus,
} from "../src/lib/reviewers/registry";

// MIT core ships only the local (Ollama) reviewer. Cloud adapters
// belong to the hosted Pro service; they are not in this repo.
describe("Reviewer registry (MIT core)", () => {
  it("ships the local Ollama reviewer", () => {
    const names = getAllReviewerNames();
    expect(names).toEqual(["ollama"]);
  });

  it("exposes the reviewer category", () => {
    const status = listReviewerStatus();
    expect(status).toHaveLength(1);
    expect(status[0]).toMatchObject({ name: "ollama", category: "local" });
  });

  it("does not include hosted-only adapters", () => {
    const names = getAllReviewerNames();
    for (const hosted of ["claude", "codex", "gemini", "openrouter", "openai-compatible"]) {
      expect(names).not.toContain(hosted);
    }
  });

  it("returns registered reviewers", () => {
    expect(getReviewers()).toHaveLength(1);
  });
});
