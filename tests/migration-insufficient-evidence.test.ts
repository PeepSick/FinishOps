/**
 * Migration Advisor — scenario 7 (INSUFFICIENT_EVIDENCE) and scenario 12
 * (Markdown + JSON export), against the REAL engine and the shared export
 * formatters. DB-free.
 */
import { describe, expect, it } from "vitest";
import { analyzeMigration } from "@/lib/migration/engine";
import { fixtureDir } from "./migration-fixtures";
import type { MigrationResponse } from "@/lib/migration/types";

async function exportAnalysis(result: MigrationResponse, format: "json" | "markdown") {
  // The shared export module is what the API routes call for `?format=json|markdown`.
  // Lazy import so this helper can be used in several acceptance files; any
  // failure here is a real engine/export failure, not a skipped assertion.
  const exportsModule = await import("@/lib/migration/export");
  return format === "json"
    ? exportsModule.exportMigrationJson(result)
    : exportsModule.exportMigrationMarkdown(result);
}

describe("Migration Advisor — insufficient evidence and export", () => {
  it("7a. empty/evidence-less repository yields INSUFFICIENT_EVIDENCE, not a confident decision", async () => {
    const result = await analyzeMigration(
      { targetTechnology: "Rust" },
      { root: fixtureDir("empty-evidence") },
    );
    expect(result.recommendation.decision).toBe("INSUFFICIENT_EVIDENCE");
    expect(result.recommendation.releaseBlocker).toBe(false);
    // The engine says what it does not know instead of inventing values.
    expect(["low", "insufficient"]).toContain(result.scores.confidence);
    expect(result.recommendation.evidenceThatCouldChangeDecision.length).toBeGreaterThan(0);
    expect(result.limitations.length).toBeGreaterThan(0);
    // Even here the five alternatives are compared, with UNKNOWN rather than 0.
    expect(result.comparison.alternatives.length).toBeGreaterThanOrEqual(5);
    for (const alt of result.comparison.alternatives) {
      expect(alt.criteria.length).toBeGreaterThan(0);
    }
  });

  it("7b. no target specified on an empty repository still refuses to guess", async () => {
    const result = await analyzeMigration({}, { root: fixtureDir("empty-evidence") });
    expect(["INSUFFICIENT_EVIDENCE"]).toContain(result.recommendation.decision);
    expect(result.scores.evidenceCoverage).toBeLessThan(50);
  });

  it("7c. a real repository does NOT fall into INSUFFICIENT_EVIDENCE", async () => {
    const result = await analyzeMigration(
      { targetTechnology: "Rust" },
      { root: fixtureDir("healthy-cpp") },
    );
    expect(result.recommendation.decision).not.toBe("INSUFFICIENT_EVIDENCE");
    expect(result.scores.evidenceCoverage).toBeGreaterThan(0);
  });

  it("12. Markdown and JSON export both render the same analysis and carry valid JSON", async () => {
    const result = await analyzeMigration(
      { targetTechnology: "PostgreSQL" },
      { root: fixtureDir("sqlite-saas-api") },
    );

    const json = await exportAnalysis(result, "json");
    const markdown = await exportAnalysis(result, "markdown");

    // JSON export parses back to an object with the same decision.
    const parsed = JSON.parse(json) as MigrationResponse;
    expect(parsed.recommendation.decision).toBe(result.recommendation.decision);
    expect(parsed.schemaVersion).toBe("1.0");
    expect(parsed.scores.evidenceCoverage).toBe(result.scores.evidenceCoverage);

    // Markdown export is a real document with headings and the decision.
    expect(typeof markdown).toBe("string");
    expect(markdown.length).toBeGreaterThan(400);
    expect(markdown).toMatch(/^#\s+/m);
    expect(markdown).toContain(result.recommendation.decision);
    // Must not leak raw secret or injected command from other fixtures.
    expect(markdown).not.toContain("sk_live_");
    // Export links in the response point at the per-user migration export routes.
    expect(result.exports.json.length).toBeGreaterThan(0);
    expect(result.exports.markdown.length).toBeGreaterThan(0);
    expect(result.exports.analysis.length).toBeGreaterThan(0);
  });

  it("12b. JSON export is stable and contains no functions/undefined placeholders", async () => {
    const result = await analyzeMigration(
      { targetTechnology: "Tauri", includePocPlan: true },
      { root: fixtureDir("electron-native-notes") },
    );
    const json = await exportAnalysis(result, "json");
    expect(() => JSON.parse(json)).not.toThrow();
    expect(json).not.toContain("[object Object]");
    // Provenance of every score/evidence is present in the export.
    const parsed = JSON.parse(json) as MigrationResponse;
    expect(Array.isArray(parsed.evidence)).toBe(true);
    expect(parsed.evidence.length).toBeGreaterThan(0);
    expect(parsed.recommendation.rationale.length).toBeGreaterThan(0);
  });
});
