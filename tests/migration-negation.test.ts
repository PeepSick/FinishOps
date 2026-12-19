/**
 * Migration Advisor — release audit blocker B1 (second-round audit RED).
 *
 * Negated requirement statements are currently recorded as positive requirement
 * signals. Example: two k8s YAML annotations "# not multi-tenant" and
 * "# no high availability needed" make SQLite → PostgreSQL recommend
 * INCREMENTAL_MIGRATION. Independent of the implementation; expected RED on
 * the unfixed engine and GREEN after the negation filter covers every term.
 *
 * Negation variants covered: not, no, never, without, doesn't/don't/does not +
 * need/require, "X is not needed/required/necessary", "no X needed".
 * Positive controls: genuinely multi-tenant / HA requirements still detected.
 */
import { describe, expect, it } from "vitest";
import { analyzeMigration } from "@/lib/migration/engine";
import { fixtureDir } from "./migration-fixtures";
import type { MigrationResponse, RequirementSignal } from "@/lib/migration/types";

type Signal = Pick<RequirementSignal, "id" | "file" | "line"> & { detail?: string };

async function run(
  fixture: string,
  request: Parameters<typeof analyzeMigration>[0],
): Promise<MigrationResponse> {
  return analyzeMigration(request, { root: fixtureDir(fixture as never) });
}

function requirementSignalsOf(result: MigrationResponse): Signal[] {
  return (result.repository.requirementSignals ?? []) as Signal[];
}

function postgresSignals(result: MigrationResponse): Signal[] {
  return requirementSignalsOf(result).filter((s) => s.id.startsWith("postgres-requirement"));
}

describe("B1 · negated requirement statements are not requirement signals", () => {
  it("two YAML annotations '# not multi-tenant' / '# no high availability needed' do NOT recommend PostgreSQL migration", async () => {
    const result = await run("negated-yaml", { targetTechnology: "PostgreSQL" });
    expect(result.recommendation.decision).not.toBe("INCREMENTAL_MIGRATION");
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    // The negated lines in both manifests must not be recorded as PG requirement signals.
    const pg = postgresSignals(result);
    expect(pg, `negated lines recorded as PostgreSQL signals: ${JSON.stringify(pg)}`).toEqual([]);
    const nec = result.scores.migrationNecessity;
    expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
  });

  it("four markdown docs stating 'This is not multi-tenant' / 'do not need high availability' etc. do NOT recommend PostgreSQL migration", async () => {
    const result = await run("negated-docs", { targetTechnology: "PostgreSQL" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    expect(postgresSignals(result), "negated doc lines recorded as PG signals").toEqual([]);
    const nec = result.scores.migrationNecessity;
    expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
  });

  it("English negation variants (doesn't need / not needed / is not required / without / no ... needed / never) are all filtered", async () => {
    const result = await run("negated-variants", { targetTechnology: "PostgreSQL" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    const pg = postgresSignals(result);
    expect(pg, `negated variants recorded as PostgreSQL signals: ${JSON.stringify(pg)}`).toEqual([]);
    // None of the negated lines may produce ANY requirement signal (pg, microservices, tauri, native).
    const all = requirementSignalsOf(result).filter((s) => !s.id.startsWith("stay-context"));
    expect(all, `negated variants recorded as requirement signals: ${JSON.stringify(all)}`).toEqual([]);
  });

  it("negated microservices / tauri / native requirements never raise necessity", async () => {
    const micro = await run("negated-variants", { targetTechnology: "Microservices" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(micro.recommendation.decision);
    expect(requirementSignalsOf(micro).filter((s) => s.id.startsWith("microservices-requirement"))).toEqual([]);
    const tauri = await run("negated-variants", { targetTechnology: "Tauri" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(tauri.recommendation.decision);
    expect(requirementSignalsOf(tauri).filter((s) => s.id.startsWith("tauri-requirement"))).toEqual([]);
    const native = await run("negated-variants", { targetTechnology: "native" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(native.recommendation.decision);
    expect(requirementSignalsOf(native).filter((s) => s.id.startsWith("native-mobile-requirement"))).toEqual([]);
  });

  it("positive control: a genuinely multi-tenant / HA repo still recommends PostgreSQL migration", async () => {
    const result = await run("positive-multitenant", { targetTechnology: "PostgreSQL" });
    expect(result.recommendation.decision).toBe("INCREMENTAL_MIGRATION");
    const pg = postgresSignals(result);
    expect(pg.length).toBeGreaterThan(0);
    for (const s of pg) expect((s as Signal & { verification?: string }).verification).toBe("unverified");
  });

  it("positive control: the original SaaS fixture still yields confirmed PG signals and INCREMENTAL_MIGRATION", async () => {
    const result = await run("sqlite-saas-api", { targetTechnology: "PostgreSQL" });
    expect(result.recommendation.decision).toBe("INCREMENTAL_MIGRATION");
    expect(postgresSignals(result).length).toBeGreaterThan(0);
  });

  it("positive control: a normal requirement sentence that merely contains 'not' later in the sentence is still detected", async () => {
    // "Requires PostgreSQL; it is not optional." — the negation is not attached to
    // the requirement term, so the signal must survive.
    const { promises: fs } = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "fo-pos-neg-"));
    try {
      await fs.mkdir(path.join(root, "src"), { recursive: true });
      await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ name: "pos-neg", version: "1.0.0", scripts: { test: "vitest run" }, dependencies: { "better-sqlite3": "^11.0.0" } }), "utf8");
      await fs.writeFile(path.join(root, "src/db.ts"), "export const ok = true;\n", "utf8");
      await fs.writeFile(path.join(root, "README.md"), [
        "# Pos Neg",
        "This service is multi-tenant. It is not optional: row-level security is required.",
        "High availability is not a nice-to-have; it is required.",
      ].join("\n"), "utf8");
      const result = await analyzeMigration({ targetTechnology: "PostgreSQL" }, { root });
      const pg = postgresSignals(result);
      expect(pg.length, "positive statements with a later 'not' must still be detected").toBeGreaterThan(0);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

/* ========================================================================== */
/* B1 (remaining) · final audit: a disabled setting value must not signal a requirement */
/* and the "X support is not required" form led to a migration recommendation.   */
/* ========================================================================== */

describe("B1-remaining · false/no/off/disabled config values and 'support is not required'", () => {
  const pgSignals = (r: MigrationResponse) => requirementSignalsOf(r).filter((s) => s.id.startsWith("postgres-requirement"));

  it("multi-tenant: false / multiTenant: false / highAvailability: disabled / PITR: none in YAML → PostgreSQL migration is not recommended", async () => {
    const result = await run("disabled-settings", { targetTechnology: "PostgreSQL" });
    expect(result.recommendation.decision).not.toBe("INCREMENTAL_MIGRATION");
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    expect(pgSignals(result), "disabled config lines were recorded as PG signals").toEqual([]);
    const nec = result.scores.migrationNecessity;
    expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
  });

  it("multiTenant: no, enabled: false child key, rls: off, horizontalScaling: 0 / multiInstance: disabled → no signal", async () => {
    const result = await run("disabled-camelcase", { targetTechnology: "PostgreSQL" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    expect(pgSignals(result), "disabled config lines were recorded as PG signals").toEqual([]);
    const nec = result.scores.migrationNecessity;
    expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
  });

  it("'Multi-tenant support is not required' and 'Non-goals: multi-tenant, high availability.' produce no signal", async () => {
    const result = await run("support-not-required", { targetTechnology: "PostgreSQL" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    expect(pgSignals(result), "support is not required / non-goals lines became PG signals").toEqual([]);
    const nec = result.scores.migrationNecessity;
    expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
  });

  it("positive control: 'Multi-tenant support is required' / 'Multi-tenant support is needed' / 'High availability is required' produce a signal", async () => {
    const { promises: fs } = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const lines = [
      "Multi-tenant support is required",
      "Multi-tenant support is needed",
      "High availability is required",
      "Multi-tenant: true",
      "multiTenant:\n  enabled: true",
    ];
    for (const line of lines) {
      const root = await fs.mkdtemp(path.join(os.tmpdir(), "fo-pos-b1k-"));
      try {
        await fs.mkdir(path.join(root, "src"), { recursive: true });
        await fs.mkdir(path.join(root, "config"), { recursive: true });
        await fs.mkdir(path.join(root, "docs"), { recursive: true });
        await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ name: "p", version: "1.0.0", scripts: { test: "vitest run" }, dependencies: { "better-sqlite3": "^11.0.0" } }), "utf8");
        await fs.writeFile(path.join(root, "src/db.ts"), "export const ok = true;\n", "utf8");
        await fs.writeFile(path.join(root, "README.md"), "# P\n\nSmall app.\n", "utf8");
        const isYaml = line.includes(":") && !line.includes(" is ");
        await fs.writeFile(path.join(root, isYaml ? "config/values.yaml" : "docs/requirements.md"), line + "\n", "utf8");
        const result = await analyzeMigration({ targetTechnology: "PostgreSQL" }, { root });
        expect(postgresSignals(result).length, `positive line produced no signal: ${JSON.stringify(line)}`).toBeGreaterThan(0);
      } finally {
        await fs.rm(root, { recursive: true, force: true });
      }
    }
  });
});
