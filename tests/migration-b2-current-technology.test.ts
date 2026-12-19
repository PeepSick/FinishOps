/**
 * Migration Advisor — release audit blocker B2 (latest audit RED):
 * the UI's "Current technology" field is required, is never sent with the
 * analyze request, and is echoed back next to the recommendation as if the
 * decision had been computed from it. A user typing "Rust" on a C project
 * believes the recommendation used that fact.
 *
 * Team decision: the field is optional; when filled it MUST be sent to
 * /api/migration/analyze as `currentTechnology`, the engine MUST use it, and a
 * value that contradicts the technology detected from the repository MUST
 * produce a visible warning. When empty, the detected value is used.
 *
 * Written from the audit + the team decision, not from the implementation.
 * Expected RED before the engine/http and panel/UI fixes land.
 */
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { MigrationResponse } from "@/lib/migration/types";
import { fixtureDir } from "./migration-fixtures";

const mocks = vi.hoisted(() => ({
  root: "",
  createJob: vi.fn(async () => 77),
  requireWorkspaceUserId: vi.fn(async () => 3),
  enterWorkspace: vi.fn(),
}));

vi.mock("../src/lib/target", () => ({ targetRoot: () => mocks.root, isTargetConnected: () => true }));
vi.mock("../src/lib/workspace-context", () => ({ requireWorkspaceUserId: mocks.requireWorkspaceUserId }));
vi.mock("../src/lib/workspace", () => ({ enterWorkspace: mocks.enterWorkspace }));
vi.mock("../src/lib/jobs/store", () => ({ createJob: mocks.createJob }));

import { analyzeMigration } from "../src/lib/migration/engine";
import { parseMigrationRequest } from "../src/lib/migration/http";
import { POST as analyzePost } from "../src/app/api/migration/analyze/route";

function jsonPost(body: unknown) {
  return new Request("http://localhost/api/migration/analyze", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

type WithCurrent = MigrationResponse & {
  request: MigrationResponse["request"] & { currentTechnology?: string | null };
  warnings?: Array<{ code?: string; message?: string; text?: string; severity?: string } | string>;
  limitations?: string[];
  recommendation: MigrationResponse["recommendation"] & { warnings?: unknown; currentTechnologyMismatch?: boolean };
  scores: MigrationResponse["scores"] & { currentTechnologyMismatch?: boolean; declaredCurrentTechnology?: string | null };
};

/** Every string in the response payload, for "warning is really present" checks. */
function flattenStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) flattenStrings(v, out);
  else if (value && typeof value === "object") for (const v of Object.values(value)) flattenStrings(v, out);
  return out;
}

function warningSurface(result: WithCurrent): string {
  const w = result.warnings ?? result.recommendation?.warnings ?? null;
  const parts = [JSON.stringify(w ?? ""), JSON.stringify(result.scores?.currentTechnologyMismatch ?? false), JSON.stringify(result.recommendation?.currentTechnologyMismatch ?? false)];
  return parts.join("\n");
}

function allText(result: WithCurrent): string {
  return flattenStrings(result).join("\n");
}

async function runEngine(req: Record<string, unknown>, fixture: string): Promise<WithCurrent> {
  return (await analyzeMigration(req as never, { root: fixtureDir(fixture as never) })) as WithCurrent;
}

describe("B2 · request parsing and the HTTP layer accept currentTechnology", () => {
  it("parseMigrationRequest keeps a trimmed currentTechnology and rejects non-strings", () => {
    const ok = parseMigrationRequest({ targetTechnology: "Rust", currentTechnology: "  TypeScript  " });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect((ok.request as WithCurrent["request"]).currentTechnology).toBe("TypeScript");
      expect(ok.request.targetTechnology).toBe("Rust");
    }
    const empty = parseMigrationRequest({ currentTechnology: "   " });
    expect(empty.ok).toBe(true);
    if (empty.ok) expect((empty.request as WithCurrent["request"]).currentTechnology ?? null).toBeNull();
    const bad = parseMigrationRequest({ currentTechnology: 42 });
    expect(bad.ok).toBe(false);
    const absent = parseMigrationRequest({ targetTechnology: "Rust" });
    expect(absent.ok).toBe(true);
    if (absent.ok) expect((absent.request as WithCurrent["request"]).currentTechnology ?? null).toBeNull();
  });

  it("POST /api/migration/analyze echoes the submitted currentTechnology on the normalized request", async () => {
    mocks.root = fixtureDir("current-tech-c-project");
    const res = await analyzePost(jsonPost({ targetTechnology: "PostgreSQL", currentTechnology: "Rust" }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as WithCurrent;
    expect(body.request.currentTechnology).toBe("Rust");
  });

  it("POST /api/migration/analyze without currentTechnology still works and leaves it empty", async () => {
    mocks.root = fixtureDir("current-tech-c-project");
    const res = await analyzePost(jsonPost({ targetTechnology: "PostgreSQL" }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as WithCurrent;
    expect(body.request.currentTechnology ?? null).toBeNull();
  });

  it("POST /api/migration/analyze with a non-string currentTechnology is a 400", async () => {
    mocks.root = fixtureDir("current-tech-c-project");
    const res = await analyzePost(jsonPost({ targetTechnology: "PostgreSQL", currentTechnology: { name: "Rust" } }));
    expect(res.status).toBe(400);
  });
});

describe("B2 · engine uses currentTechnology", () => {
  it("a contradicting currentTechnology produces a visible warning (C project declared as Rust)", async () => {
    const result = await runEngine({ targetTechnology: "PostgreSQL", currentTechnology: "Rust" }, "current-tech-c-project");
    expect(result.request.currentTechnology).toBe("Rust");
    const surface = warningSurface(result);
    expect(
      /mismatch|contradict|does not match|doesn't match|differ|conflict|uyuşm|çeliş|tutmuyor/i.test(surface),
      `no warning surface for mismatched currentTechnology: ${surface}`,
    ).toBe(true);
    // The warning names both the declared and the detected technology.
    const text = allText(result);
    expect(text).toMatch(/Rust/);
    expect(text).toMatch(/\bC\b/);
  });

  it("the engine does NOT silently accept a contradicting currentTechnology: the response no longer treats it as matching the repo", async () => {
    const contradict = await runEngine({ currentTechnology: "Rust" }, "current-tech-c-project");
    const detected = await runEngine({}, "current-tech-c-project");
    // A contradicting declaration must be observable in the decision itself, not only echoed in `request`.
    const withoutRequest = (r: WithCurrent) => {
      const { generatedAt: _g, exports: _e, request: _r, ...rest } = r as unknown as Record<string, unknown>;
      return JSON.stringify(rest);
    };
    expect(
      withoutRequest(contradict) === withoutRequest(detected),
      "currentTechnology='Rust' on a C project produced the exact same result as an empty request (excluding the request field) (unused)",
    ).toBe(false);
    expect(warningSurface(contradict)).toMatch(/mismatch|contradict|does not match|doesn't match|differ|conflict|uyuşm|çeliş|tutmuyor/i);
  });

  it("a matching currentTechnology (TypeScript on the React/TS project) is accepted without a mismatch warning", async () => {
    const ok = await runEngine({ targetTechnology: "Rust", currentTechnology: "TypeScript" }, "current-tech-mismatch");
    expect(ok.request.currentTechnology).toBe("TypeScript");
    expect(warningSurface(ok)).not.toMatch(/mismatch|contradict|uyuşm|çeliş/i);
  });

  it("an empty currentTechnology falls back to the detected technology (no mismatch warning, request field empty/null)", async () => {
    const result = await runEngine({ targetTechnology: "Rust" }, "current-tech-mismatch");
    expect(result.request.currentTechnology ?? null).toBeNull();
    expect(warningSurface(result)).not.toMatch(/mismatch|contradict|uyuşm|çeliş/i);
    // The detected technology is present in the repository intelligence (the fallback source).
    const techNames = (result.repository.technologies ?? []).map((t) => `${t.id} ${t.name}`);
    expect(techNames.join(" ")).toMatch(/typescript/i);
  });

  it("the warning is also present on a contradicting declaration when a migration target is set", async () => {
    const result = await runEngine({ targetTechnology: "PostgreSQL", currentTechnology: "Rust" }, "current-tech-c-project");
    expect(/mismatch|contradict|does not match|doesn't match|differ|conflict|uyuşm|çeliş|tutmuyor/i.test(warningSurface(result))).toBe(true);
    // And the contradicting value must not be echoed as the current technology without the warning being visible.
    const text = allText(result);
    expect(text).toMatch(/Rust/);
  });
});

describe("B2 · UI panel (browser E2E does the real click; here: the source contract)", () => {
  it("the panel is optional and sends currentTechnology in the analyze request", async () => {
    const src = await fs.readFile(path.resolve(__dirname, "../src/components/migration/MigrationAdvisorPanel.tsx"), "utf8");
    // Optional: no early return / form error when the field is empty.
    expect(/if\s*\(\s*!currentTech\.trim\(\)\s*\)/.test(src), "currentTech still blocks with a required early return").toBe(false);
    // The analyze request builder carries the trimmed value.
    expect(/currentTechnology\s*:/.test(src), "panel does not put the currentTechnology field in the request").toBe(true);
  });

  it("the UI never shows the typed currentTech as 'Current technology' next to a recommendation without the detected value", async () => {
    const screens = await fs.readFile(path.resolve(__dirname, "../src/components/migration/screens.tsx"), "utf8");
    // After B2 the latest-analysis card must not echo the free-text input as if it were the decision's input.
    const echoesFreeText = /\{\s*currentTech\s*\|\|\s*t\("migration\.unknown"\)\s*\}/.test(screens);
    expect(echoesFreeText, "the card still echoes the user-entered text as 'Current technology'").toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* Temp repo helper for a future-proof positive control (kept minimal).       */
/* -------------------------------------------------------------------------- */

describe("B2 · engine fallback uses the detected primary language", () => {
  let tmp = "";
  beforeAll(async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), "fo-b2-"));
    await fs.mkdir(path.join(tmp, "src"), { recursive: true });
    await fs.writeFile(path.join(tmp, "Makefile"), "all:\n\tgcc -o app src/main.c\n", "utf8");
    await fs.writeFile(path.join(tmp, "src/main.c"), "#include <stdio.h>\nint main(void){ puts(\"hi\"); return 0; }\n", "utf8");
    await fs.writeFile(path.join(tmp, "README.md"), "# Tiny C app\n", "utf8");
  });
  afterAll(async () => {
    if (tmp) await fs.rm(tmp, { recursive: true, force: true });
  });

  it("empty currentTechnology → engine uses detected C; declaring Go contradicts it and warns", async () => {
    const detected = (await analyzeMigration({}, { root: tmp })) as WithCurrent;
    const techIds = (detected.repository.technologies ?? []).map((t) => t.id);
    expect(techIds).toContain("c");
    expect(warningSurface(detected)).not.toMatch(/mismatch|contradict|uyuşm|çeliş/i);
    const contradicted = (await analyzeMigration({ currentTechnology: "Go" } as never, { root: tmp })) as WithCurrent;
    expect(/mismatch|contradict|does not match|doesn't match|differ|conflict|uyuşm|çeliş|tutmuyor/i.test(warningSurface(contradicted))).toBe(true);
  });
});
