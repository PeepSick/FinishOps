/**
 * Migration Advisor — 4. round audit independent tests.
 *
 * 1) B1 (remaining): the bullet list UNDER a "## Non-goals" / "Out of scope:"
 *    heading ("- multi-tenant", "- high availability") must not count as a signal.
 *    Positive control: the same bullets under "## Goals" / "## Requirements"
 *    must produce a signal.
 * 2) False mismatch warning: in a TypeScript + SQLite repo, declaring "SQLite",
 *    "Node.js", "React" matches discovery → NO warning.
 * 3) Positive sentences like "must not be disabled" / "cannot be turned off"
 *    must not be suppressed (must produce a signal).
 * 4) Single-line forms: table cell "| Multi-tenant | No |",
 *    "(won't do)", "Multi-tenant? No.", "We decided against multi-tenant."
 *    → must not count as a signal.
 *
 * Runs against the real engine + temporary repos without touching engine code. If red,
 * The engine fix has not landed yet; the test is accepted once green.
 */
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeMigration } from "@/lib/migration/engine";
import { discoverRepository } from "@/lib/migration/intelligence";
import type { MigrationResponse } from "@/lib/migration/types";

const BASE_PKG = {
  name: "scope-fixture",
  version: "1.0.0",
  private: true,
  scripts: { test: "vitest run" },
  dependencies: { "better-sqlite3": "^11.0.0" },
};

interface TempRepo {
  root: string;
  cleanup: () => Promise<void>;
}

async function makeRepo(files: Record<string, string>, pkg: Record<string, unknown> = BASE_PKG): Promise<TempRepo> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "fo-scope-"));
  await fs.mkdir(path.join(root, "src"), { recursive: true });
  await fs.writeFile(path.join(root, "package.json"), JSON.stringify(pkg, null, 2), "utf8");
  await fs.writeFile(path.join(root, "src", "index.js"), "export const app = true;\n", "utf8");
  await fs.writeFile(path.join(root, "src", "db.ts"), 'import Database from "better-sqlite3";\nexport const db = new Database("app.db");\n', "utf8");
  await fs.writeFile(path.join(root, "README.md"), "# Scope Fixture\n\nA small SQLite app.\n", "utf8");
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content, "utf8");
  }
  return { root, cleanup: () => fs.rm(root, { recursive: true, force: true }) };
}

async function pgSignals(root: string): Promise<string[]> {
  const result = await analyzeMigration({ targetTechnology: "PostgreSQL" }, { root });
  return ((result.repository.requirementSignals ?? []) as Array<{ id: string }>)
    .map((s) => s.id)
    .filter((id) => id.startsWith("postgres-requirement"));
}

async function decisionOn(root: string): Promise<MigrationResponse> {
  return analyzeMigration({ targetTechnology: "PostgreSQL" }, { root });
}

const NON_GOALS_LIST = (label: string) =>
  `# Project\n\n${label}\n\n- multi-tenant\n- high availability\n`;

describe("round 4 B1 · bullet lists under 'Non-goals' / 'Out of scope' headings are not signals", () => {
  it("README.md + docs/adr.md '## Non-goals' lists → PostgreSQL migration is not recommended, no PG signal", async () => {
    const repo = await makeRepo({
      "README.md": NON_GOALS_LIST("## Non-goals"),
      "docs/adr.md": "# ADR 001\n\n## Non-goals\n\n- multi-tenant\n- high availability\n",
    });
    try {
      const result = await decisionOn(repo.root);
      expect(result.repository.requirementSignals ?? []).toEqual(
        ((result.repository.requirementSignals ?? []) as Array<{ id: string }>).filter((s) => s.id.startsWith("stay-context")),
      );
      expect(result.recommendation.decision).not.toBe("INCREMENTAL_MIGRATION");
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
      const nec = result.scores.migrationNecessity;
      expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
      expect(await pgSignals(repo.root)).toEqual([]);
    } finally {
      await repo.cleanup();
    }
  });

  it("README.md + docs/adr.md 'Out of scope:' lists → no signal, no migration recommended", async () => {
    const repo = await makeRepo({
      "README.md": NON_GOALS_LIST("Out of scope:"),
      "docs/adr.md": "# ADR 001\n\nOut of scope:\n\n- multi-tenant\n- high availability\n",
    });
    try {
      const result = await decisionOn(repo.root);
      expect(await pgSignals(repo.root)).toEqual([]);
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
      const nec = result.scores.migrationNecessity;
      expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
    } finally {
      await repo.cleanup();
    }
  });

  it("plain bullet list under 'Out of scope:' (README) + bold label '**Out of scope:**' (ADR) → no signal", async () => {
    const repo = await makeRepo({
      "README.md": "# Project\n\nOut of scope:\n\n- multi-tenant\n- high availability\n",
      "docs/adr.md": "# ADR 001\n\n**Out of scope:**\n\n- multi-tenant\n- high availability\n",
    });
    try {
      expect(await pgSignals(repo.root)).toEqual([]);
    } finally {
      await repo.cleanup();
    }
  });

  it("same bullets under '## Goals' / '## Requirements' → signal IS PRODUCED and INCREMENTAL_MIGRATION", async () => {
    const repo = await makeRepo({
      "README.md": NON_GOALS_LIST("## Goals"),
      "docs/adr.md": "# ADR 001\n\n## Requirements\n\n- multi-tenant\n- high availability\n",
    });
    try {
      const result = await decisionOn(repo.root);
      expect((await pgSignals(repo.root)).length).toBeGreaterThanOrEqual(2);
      expect(result.recommendation.decision).toBe("INCREMENTAL_MIGRATION");
      const nec = result.scores.migrationNecessity;
      expect(typeof nec === "number" ? nec : 0).toBeGreaterThanOrEqual(55);
    } finally {
      await repo.cleanup();
    }
  });

  it("after a '## Non-goals' section, a same-level '## Goals' reopens signals; a lower-level heading (###) does not break scope", async () => {
    const repo = await makeRepo({
      "README.md": "# Project\n\n## Non-goals\n\n### Database\n- multi-tenant\n\n## Goals\n\n- high availability\n",
      "docs/adr.md": "# ADR 001\n\n## Non-goals\n\n- multi-tenant\n\n## Goals\n\n- high availability\n",
    });
    try {
      const result = await decisionOn(repo.root);
      // The Goals items must produce signals, the Non-goals items must not.
      const signals = (await pgSignals(repo.root)).map((id) => id.split(":").pop());
      expect(signals.sort()).toEqual(["10", "9"]);
      // Two positive docs files are below the confirmed threshold (0.25 each),
      // but the requirement must be recorded and necessity must rise.
      expect(result.scores.migrationNecessity).toBeGreaterThan(10);
      expect(result.recommendation.decision).not.toBe("STAY");
    } finally {
      await repo.cleanup();
    }
  });
});

describe("round 4 B1 · single-line negative forms are not signals", () => {
  it("table cells '| Multi-tenant | No |' and '| High availability | No |' → no signal", async () => {
    const repo = await makeRepo({
      "docs/features.md": "| Feature | Status |\n|---|---|\n| Multi-tenant | No |\n| High availability | No |\n\n| Feature | Plan |\n|---|---|\n| Multi-tenant | Yes |\n| High availability | Yes |\n",
      "docs/more.md": "| Feature | Status |\n|---|---|\n| Multi-tenant | No |\n| High availability | No |\n",
    });
    try {
      const result = await decisionOn(repo.root);
      // Only the two "Yes" rows may produce signals; the "No" rows must not.
      const lines = (await pgSignals(repo.root)).map((id) => id.split(":").pop());
      expect(lines).not.toContain("3");
      expect(lines).not.toContain("4");
      expect(lines).not.toContain("6");
      expect(lines).not.toContain("7");
      expect(result.recommendation.decision).not.toBe("INCREMENTAL_MIGRATION");
    } finally {
      await repo.cleanup();
    }
  });

  it("'(won't do)' and 'Multi-tenant? No.' and 'We decided against multi-tenant.' produce no signal", async () => {
    const repo = await makeRepo({
      "docs/a.md": "Multi-tenant (won't do)\nHigh availability (won't do)\n",
      "docs/b.md": "Multi-tenant? No.\nHigh availability? No.\n",
      "docs/c.md": "We decided against multi-tenant.\nWe decided against high availability.\n",
    });
    try {
      const result = await decisionOn(repo.root);
      expect(await pgSignals(repo.root)).toEqual([]);
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    } finally {
      await repo.cleanup();
    }
  });

  it("positive control: table '| Multi-tenant | Yes |' and 'Multi-tenant is required.' produce a signal", async () => {
    const repo = await makeRepo({
      "docs/features.md": "| Feature | Status |\n|---|---|\n| Multi-tenant | Yes |\n",
      "docs/req.md": "Multi-tenant is required.\nHigh availability is required.\n",
    });
    try {
      const result = await decisionOn(repo.root);
      expect((await pgSignals(repo.root)).length).toBeGreaterThanOrEqual(2);
      // A single doc with two positive lines stays below the confirmed threshold
      // (0.25 weight per docs file); the signals are recorded and necessity rises.
      expect(result.scores.migrationNecessity).toBeGreaterThan(10);
      expect(["INCREMENTAL_MIGRATION", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
      // A second doc confirms the requirement -> PostgreSQL migration is offered.
      const repo2 = await makeRepo({
        "docs/features.md": "| Feature | Status |\n|---|---|\n| Multi-tenant | Yes |\n",
        "docs/req.md": "Multi-tenant is required.\nHigh availability is required.\n",
        "docs/adr.md": "# ADR\n\nWe require multi-tenant isolation and high availability.\n",
      }, { ...BASE_PKG });
      try {
        const r2 = await decisionOn(repo2.root);
        expect(r2.recommendation.decision).toBe("INCREMENTAL_MIGRATION");
      } finally {
        await repo2.cleanup();
      }
    } finally {
      await repo.cleanup();
    }
  });
});

describe("round 4 B1 · positive sentences must not be suppressed", () => {
  it("'Multi-tenant isolation must not be disabled.' and 'Row-level security cannot be turned off.' produce a signal", async () => {
    const repo = await makeRepo({
      "docs/a.md": "Multi-tenant isolation must not be disabled.\n",
      "docs/b.md": "Row-level security cannot be turned off.\n",
      "docs/c.md": "High availability must not be turned off.\n",
    });
    try {
      const result = await decisionOn(repo.root);
      const sig = await pgSignals(repo.root);
      expect(sig.length, `suppressed positive sentences: ${JSON.stringify(sig)}`).toBeGreaterThanOrEqual(2);
      expect(result.scores.migrationNecessity).toBeGreaterThan(10);
    } finally {
      await repo.cleanup();
    }
  });

  it("N6 positive sentences (cannot handle concurrent writers, Without RLS we cannot ship, Zero downtime needs HA) produce a signal", async () => {
    for (const sentence of [
      "SQLite cannot handle our concurrent writers",
      "SQLite is not enough for concurrent writers",
      "Without row-level security we cannot ship",
      "We can't go on without PostgreSQL",
      "Zero downtime deploys need high availability",
      "doesn't support row-level security, which we require",
    ]) {
      const repo = await makeRepo({ "docs/need.md": sentence + "\n" });
      try {
        const sig = await pgSignals(repo.root);
        expect(sig.length, `suppressed: ${sentence}`).toBeGreaterThan(0);
      } finally {
        await repo.cleanup();
      }
    }
  });
});

describe("round 4 B2 · false mismatch warning: compatible declarations (SQLite / Node.js / React) produce no warning", () => {
  const TS_SQLITE_PKG = {
    name: "ts-sqlite-app",
    version: "1.0.0",
    private: true,
    scripts: { test: "vitest run" },
    dependencies: { "better-sqlite3": "^11.0.0", react: "^18.2.0", "react-dom": "^18.2.0" },
    devDependencies: { typescript: "^5.3.0", "@types/react": "^18.2.0" },
  };

  it("in a TypeScript + SQLite + React repo, declarations of 'SQLite', 'Node.js', 'React', 'TypeScript' produce no warning", async () => {
    const repo = await makeRepo(
      {
        "tsconfig.json": JSON.stringify({ compilerOptions: { jsx: "react-jsx", strict: true } }),
        "src/App.tsx": 'export function App() { return <div>hi</div>; }\n',
      },
      TS_SQLITE_PKG,
    );
    try {
      for (const declared of ["SQLite", "Node.js", "React", "TypeScript"]) {
        const result = await analyzeMigration({ currentTechnology: declared } as never, { root: repo.root });
        const mismatches = (result.warnings ?? []).filter((w: { code?: string }) => w.code === "CURRENT_TECHNOLOGY_MISMATCH");
        expect(mismatches, `'${declared}' produced a false mismatch warning`).toEqual([]);
        expect(result.scores.currentTechnologyMismatch ?? false, `mismatch flag is on for '${declared}'`).toBe(false);
        const assessment = (result as MigrationResponse & { currentTechnology?: { conflict?: boolean; matches?: boolean | null } }).currentTechnology;
        expect(assessment?.conflict ?? false).toBe(false);
        expect(assessment?.matches ?? true).not.toBe(false);
      }
    } finally {
      await repo.cleanup();
    }
  });

  it("a genuinely conflicting declaration ('Rust' on a TypeScript+SQLite repo) still produces a mismatch warning", async () => {
    const repo = await makeRepo({ "src/App.tsx": "export const x = 1;\n" }, TS_SQLITE_PKG);
    try {
      const result = await analyzeMigration({ currentTechnology: "Rust" } as never, { root: repo.root });
      const mismatches = (result.warnings ?? []).filter((w: { code?: string }) => w.code === "CURRENT_TECHNOLOGY_MISMATCH");
      expect(mismatches.length).toBe(1);
      expect(result.scores.currentTechnologyMismatch).toBe(true);
    } finally {
      await repo.cleanup();
    }
  });

  it("in a pure Node.js repo, 'Node.js' and 'JavaScript' produce no warning; 'SQLite' produces a mismatch", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "fo-scope-node-"));
    try {
      await fs.mkdir(path.join(root, "src"), { recursive: true });
      await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ name: "node-only", version: "1.0.0", scripts: { start: "node src/index.js" }, dependencies: { express: "^4.18.0" } }), "utf8");
      await fs.writeFile(path.join(root, "src/index.js"), "const express = require('express'); express().listen(3000);\n", "utf8");
      await fs.writeFile(path.join(root, "README.md"), "# Node API\n", "utf8");
      const detected = await discoverRepository(root, { targetTechnology: "Rust" });
      expect((detected.technologies ?? []).map((t) => t.id)).toEqual(expect.arrayContaining(["nodejs"]));
      for (const declared of ["Node.js", "JavaScript"]) {
        const result = await analyzeMigration({ currentTechnology: declared } as never, { root });
        expect(result.scores.currentTechnologyMismatch ?? false, `'${declared}' false mismatch`).toBe(false);
      }
      const sqlite = await analyzeMigration({ currentTechnology: "SQLite" } as never, { root });
      expect(sqlite.scores.currentTechnologyMismatch).toBe(true);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("round 4 B1 · out-of-scope heading variants", () => {
  it("bullets under '## What is out of scope' / '## Excluded' headings are also not signals", async () => {
    // The 4th-round example was "## Non-goals"; heading synonyms follow the same rule.
    const repo = await makeRepo({
      "README.md": "# Project\n\n## What is out of scope\n\n- multi-tenant\n- high availability\n",
      "docs/adr.md": "# ADR\n\n## Excluded\n\n- multi-tenant\n- high availability\n",
    });
    try {
      const sig = await pgSignals(repo.root);
      expect(sig, `out-of-scope heading produced a signal: ${JSON.stringify(sig)}`).toEqual([]);
    } finally {
      await repo.cleanup();
    }
  });

  it("positive control: the same bullets under '## In scope' produce a signal", async () => {
    const repo = await makeRepo({
      "README.md": "# Project\n\n## In scope\n\n- multi-tenant\n- high availability\n",
      "docs/adr.md": "# ADR\n\n## In scope\n\n- multi-tenant\n- high availability\n",
    });
    try {
      expect((await pgSignals(repo.root)).length).toBeGreaterThanOrEqual(2);
    } finally {
      await repo.cleanup();
    }
  });
});
