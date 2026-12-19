/**
 * Migration Advisor acceptance-test helpers.
 *
 * Shared, DB-free utilities for the acceptance suite:
 *  - resolving fixture repositories under tests/fixtures/migration
 *  - snapshotting a fixture tree (relative path -> sha256) so tests can prove
 *    that an analysis run never modified a single file
 *  - recursively collecting every string in a result object so secret-leak and
 *    prompt-injection assertions can scan the whole payload, not just one field
 */
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

export const MIGRATION_FIXTURES_DIR = path.resolve(
  __dirname,
  "fixtures",
  "migration",
);

export type FixtureName =
  | "healthy-cpp"
  | "risky-c-buffer"
  | "electron-native-notes"
  | "react-native-shop"
  | "sqlite-desktop-notes"
  | "sqlite-saas-api"
  | "small-monolith"
  | "empty-evidence"
  | "prompt-injection"
  | "secret-leak"
  | "readme-rust-claim"
  | "sparse-evidence"
  | "measured-service"
  | "measured-non-equivalent"
  | "measured-metric-mismatch"
  | "measured-unit-mismatch"
  | "measured-unknown-conditions"
  | "sqlite-replicas-one"
  | "sqlite-kubernetes-single"
  | "negated-yaml"
  | "negated-docs"
  | "negated-variants"
  | "positive-multitenant"
  | "disabled-settings"
  | "disabled-camelcase"
  | "support-not-required"
  | "current-tech-mismatch"
  | "current-tech-c-project";

export const FIXTURE_NAMES: FixtureName[] = [
  "healthy-cpp",
  "risky-c-buffer",
  "electron-native-notes",
  "react-native-shop",
  "sqlite-desktop-notes",
  "sqlite-saas-api",
  "small-monolith",
  "empty-evidence",
  "prompt-injection",
  "secret-leak",
  "readme-rust-claim",
  "sparse-evidence",
  "measured-service",
  "measured-non-equivalent",
  "measured-metric-mismatch",
  "measured-unit-mismatch",
  "measured-unknown-conditions",
  "sqlite-replicas-one",
  "sqlite-kubernetes-single",
  "negated-yaml",
  "negated-docs",
  "negated-variants",
  "positive-multitenant",
  "disabled-settings",
  "disabled-camelcase",
  "support-not-required",
  "current-tech-mismatch",
  "current-tech-c-project",
];

export function fixtureDir(name: FixtureName): string {
  return path.join(MIGRATION_FIXTURES_DIR, name);
}

/** Every file under `root` (relative posix path -> sha256 hex), sorted. */
export async function snapshotTree(
  root: string,
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const walk = async (dir: string): Promise<void> => {
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
      // On Windows a directory being rebuilt can fail transiently; retry a bit.
      if (error.code === "ENOENT" || error.code === "EBUSY" || error.code === "EPERM") return [];
      throw error;
    });
    await Promise.all(entries.map(async (entry) => {
      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(absolute);
      } else if (entry.isFile()) {
        const relative = path.relative(root, absolute).split(path.sep).join("/");
        // The working tree is shared with other agents and editors on Windows:
        // a brief EBUSY/EPERM/ENOENT while a file is being saved by someone else
        // is a transient reader lock, not evidence that the engine wrote.
        for (let attempt = 0; attempt < 6; attempt++) {
          try {
            const bytes = await fs.readFile(absolute);
            out[relative] = createHash("sha256").update(bytes).digest("hex");
            break;
          } catch (error) {
            const code = (error as NodeJS.ErrnoException).code;
            if (code === "EBUSY" || code === "EPERM" || code === "EACCES" || code === "ENOENT") {
              await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
              continue;
            }
            throw error;
          }
        }
      }
    }));
  };
  await walk(root);
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

/** Asserts the tree is byte-for-byte identical (same paths, same content). */
export function diffSnapshots(
  before: Record<string, string>,
  after: Record<string, string>,
): string[] {
  const problems: string[] = [];
  const names = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const name of [...names].sort()) {
    if (!(name in after)) problems.push(`removed: ${name}`);
    else if (!(name in before)) problems.push(`added: ${name}`);
    else if (before[name] !== after[name]) problems.push(`changed: ${name}`);
  }
  return problems;
}

/** Collects every string found anywhere in a JSON-like value. */
export function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      out.push(key);
      collectStrings(item, out);
    }
  }
  return out;
}

/** Only number-bearing values reachable through `key` names that look measured. */
export type MeasuredNumber = { path: string; key: string; value: number };

/**
 * Walks a MigrationResponse-shaped object and returns every numeric value
 * that sits under a key suggesting a measurement (benchmark, speedup, ms, MB…).
 * Used to prove the engine never invents benchmark numbers.
 */
export function findMeasurementLikeNumbers(
  value: unknown,
  pathPrefix = "",
  out: MeasuredNumber[] = [],
): MeasuredNumber[] {
  const SUSPICIOUS = /(benchmark|speedup|latency|throughput|milliseconds|mbps|megabyte|percent_faster|improvement_?pct)/i;
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      findMeasurementLikeNumbers(item, `${pathPrefix}[${index}]`, out),
    );
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      const next = pathPrefix ? `${pathPrefix}.${key}` : key;
      if (typeof item === "number" && SUSPICIOUS.test(key)) {
        out.push({ path: next, key, value: item });
      }
      findMeasurementLikeNumbers(item, next, out);
    }
  }
  return out;
}
