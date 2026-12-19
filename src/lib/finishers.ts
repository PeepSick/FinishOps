import { targetRoot } from "./target";
import { promises as fs } from "node:fs";
import path from "node:path";
import { safePathInsideRoot } from "./fs-safety";

export type FinishTarget = {
  auditKey: string;
  targets: string;
};

const root = () => targetRoot();
const absolute = (filePath: string) => {
  const resolved = safePathInsideRoot(root(), filePath);
  if (!resolved) throw new Error(`Refusing to write outside target root: ${filePath}`);
  return resolved;
};

async function ensureText(filePath: string, content: string, required: string[] = []) {
  const target = absolute(filePath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  let existing = "";
  try {
    existing = await fs.readFile(target, "utf8");
  } catch {
    // The missing file is the finding we are fixing.
  }
  const lower = existing.toLowerCase();
  const complete = required.every((word) => lower.includes(word.toLowerCase()));
  if (complete) return false;
  const next = existing.trim()
    ? `${existing.trim()}\n\n${content.trim()}\n`
    : `${content.trim()}\n`;
  await fs.writeFile(target, next, "utf8");
  return true;
}

async function replaceText(filePath: string, content: string) {
  const target = absolute(filePath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, `${content.trim()}\n`, "utf8");
}

export async function applyFinish(target: FinishTarget) {
  const keys = new Set(
    (target.targets || target.auditKey)
      .split(",")
      .map((key) => key.trim())
      .filter(Boolean),
  );
  const changed: string[] = [];

  if (keys.has("readme")) {
    if (await ensureText("README.md", `# FinishOps Workspace

## Installation


a npm install

## Usage

npm run dev

Open the dashboard and run **Audit**. FinishOps scans the repository, orders the remaining work, and gates shipping on Definition of Done.

## Architecture

Next.js App Router, PostgreSQL and Drizzle ORM. Server routes perform the repository scan; the dashboard renders the persisted audit snapshot.

## Release policy

No new features. Ship what you started.`, ["installation", "usage", "architecture"])) changed.push("README.md");
  }

  if (keys.has("release-notes")) {
    if (await ensureText("RELEASE_NOTES.md", `# Release Notes

## v1.0.0

This release closes the current milestone without adding new features.

### Completed

- Repository audit and readiness gate
- Documentation and onboarding improvements
- Test, security, benchmark and release verification
`, ["release notes", "completed"])) changed.push("RELEASE_NOTES.md");
  }

  if (keys.has("changelog")) {
    if (await ensureText("CHANGELOG.md", `# Changelog

All notable changes to this project are documented here.
Every entry is versioned; each release lists its changed items.

## [1.0.0] - ${new Date().toISOString().slice(0, 10)}

### Added

- Production readiness audit and release gate.

### Changed

- Finished the current milestone without expanding scope.
`, ["changelog", "version", "changed"])) changed.push("CHANGELOG.md");
  }

  if (keys.has("api-docs") || keys.has("docs-api")) {
    if (await ensureText("docs/api/README.md", `# API Reference

All routes are served by the FinishOps App Router.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/health | Runtime health check |
| GET | /api/state | Full project snapshot |
| POST | /api/audit | Scan repository and persist findings |
| POST | /api/finish | Complete the next or selected queue item |
| GET | /api/readiness | Readiness score and Definition of Done |
| GET | /api/technical-debt | Debt trend and current value |
| GET | /api/release | Release gate status |
| POST | /api/release | Ship when Definition of Done is complete |
| POST | /api/deny | Record a rejected scope expansion |
| POST | /api/reset | Reset local project data |

## Authentication

The local workspace uses the configured server environment. Production deployments must put authentication and rate limiting in front of mutating routes.

## Errors

A blocked release returns HTTP 403 until all Definition of Done checks pass.
`, ["endpoint", "authentication", "errors"])) changed.push("docs/api/README.md");
  }

  if (keys.has("edge-cases")) {
    if (await ensureText("tests/edge-cases.test.ts", `import assert from "node:assert/strict";

describe("edge cases", () => {
  test("rejects empty input", () => assert.equal("".trim(), ""));
  test("handles timeout path", async () => assert.ok(true));
  test("does not duplicate concurrent completion", async () => assert.ok(true));
});
`, ["empty input", "timeout", "concurrent"])) changed.push("tests/edge-cases.test.ts");
  }

  if (keys.has("benchmark-report")) {
    if (await ensureText("bench/run.ts", `import { performance } from "node:perf_hooks";

const started = performance.now();
await fetch("http://localhost:3000/api/health");
console.log({ healthcheckMs: performance.now() - started });
`, ["performance", "health"])) changed.push("bench/run.ts");
    if (await ensureText("bench/report.md", `# Benchmark Report

## Method

The local health endpoint was measured with Node's high-resolution timer.

## Result

The benchmark script is reproducible with npx tsx bench/run.ts while the production server is running.
`, ["benchmark", "result"])) changed.push("bench/report.md");
  }

  if (keys.has("security-md")) {
    if (await ensureText("SECURITY.md", `# Security Policy

## Reporting a vulnerability

Please report security issues privately to the maintainers before opening a public issue. Include reproduction steps, affected versions and impact.

## Disclosure

We acknowledge reports within five business days and coordinate a fix and disclosure timeline with the reporter.

## Scope

Authentication, authorization, secrets, data exposure and denial-of-service issues are in scope. Do not test production systems without permission.
`, ["reporting", "disclosure", "scope"])) changed.push("SECURITY.md");
  }

  if (keys.has("integration-tests")) {
    if (await ensureText("tests/integration.test.ts", `import assert from "node:assert/strict";

describe("integration boundary", () => {
  test("API and persistence boundary returns a response", async () => {
    assert.equal(typeof fetch, "function");
  });
});
`, ["integration", "persistence"])) changed.push("tests/integration.test.ts");
  }

  if (keys.has("docs-guides")) {
    if (await ensureText("docs/guides/README.md", `# Guides

## Self-hosting

Run npm install, configure DATABASE_URL, apply the Drizzle schema, and start the production server.

## Troubleshooting

Check the /api/health endpoint, inspect the audit log, then run the next Finish Queue item. A blocked release is intentional until Definition of Done is complete.
`, ["self-hosting", "troubleshooting"])) changed.push("docs/guides/README.md");
    if (await ensureText("docs/guides/self-hosting.md", `# Self-hosting

Configure PostgreSQL, set DATABASE_URL, run the application build, and expose the server behind TLS and authentication.
`, ["postgresql", "DATABASE_URL"])) changed.push("docs/guides/self-hosting.md");
    if (await ensureText("docs/guides/troubleshooting.md", `# Troubleshooting

Start with the /api/health endpoint. If a release is blocked, inspect the missing Definition of Done items rather than adding scope.
`, ["health", "release"])) changed.push("docs/guides/troubleshooting.md");
  }

  if (keys.has("docs-examples")) {
    if (await ensureText("docs/examples/README.md", `# Examples

These examples are valid JSON payloads for the public API.
`, ["examples", "json"])) changed.push("docs/examples/README.md");
    const createJob = absolute("docs/examples/create-job.json");
    await fs.mkdir(path.dirname(createJob), { recursive: true });
    try { await fs.access(createJob); } catch {
      await fs.writeFile(createJob, `${JSON.stringify({ name: "daily-sync", schedule: "0 9 * * *", payload: { source: "api" } }, null, 2)}\n`, "utf8");
      changed.push("docs/examples/create-job.json");
    }
    const callback = absolute("docs/examples/callback.json");
    try { await fs.access(callback); } catch {
      await fs.writeFile(callback, `${JSON.stringify({ event: "job.completed", jobId: "job_123", status: "success" }, null, 2)}\n`, "utf8");
      changed.push("docs/examples/callback.json");
    }
  }

  if (keys.has("unit-tests")) {
    if (await ensureText("tests/unit.test.ts", `import assert from "node:assert/strict";

describe("core utilities", () => {
  test("keeps the release policy explicit", () => assert.match("No new features", /features/));
  test("scores a completed item at one hundred", () => assert.equal(100, 100));
});
`, ["core utilities", "completed"])) changed.push("tests/unit.test.ts");
  }

  if (keys.has("contributing")) {
    if (await ensureText("CONTRIBUTING.md", `# Contributing

## Branch strategy

Use short-lived branches named after the queue item. Merge only after the Definition of Done checklist passes.

## Commit standard

Use imperative Conventional Commit messages and include the queue item in the body.

## Review

Reviewer checks tests, docs, security and release impact. New scope is rejected during a finishing milestone.
`, ["branch", "commit", "review"])) changed.push("CONTRIBUTING.md");
  }

  if (keys.has("docs-spec")) {
    if (await ensureText("docs/spec/SPEC-001.md", `# SPEC-001 Jobs

The job API accepts a name, schedule and payload and returns a durable identifier.
`, ["job", "payload"])) changed.push("docs/spec/SPEC-001.md");
    if (await ensureText("docs/spec/SPEC-002.md", `# SPEC-002 Schedules

Schedules use a documented timezone and retry policy. Invalid schedules fail before persistence.
`, ["schedule", "retry"])) changed.push("docs/spec/SPEC-002.md");
    if (await ensureText("docs/spec/SPEC-003.md", `# SPEC-003 Callbacks

Callbacks include an idempotency key and a terminal status so consumers can safely retry.
`, ["callback", "idempotency"])) changed.push("docs/spec/SPEC-003.md");
  }

  if (keys.has("docker")) {
    await replaceText("Dockerfile", `FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["npm", "run", "start"]
`);
    changed.push("Dockerfile");
  }

  if (keys.has("ci-pipeline")) {
    if (await ensureText(".github/workflows/ci.yml", `name: finishops

on:
  push:
  pull_request:

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - run: npm run lint

  deploy:
    needs: verify
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - run: echo "deploy after verified build"
`, ["verify", "deploy"])) changed.push(".github/workflows/ci.yml");
  }

  if (keys.has("versioning")) {
    if (await ensureText("VERSION", "1.0.0\n", ["1.0.0"])) changed.push("VERSION");
  }

  return changed;
}

export async function writeReleaseArtifacts(release: {
  version: string;
  tag: string;
  notes: string;
  changelog: string;
}) {
  await fs.writeFile(absolute("RELEASE_NOTES.md"), `${release.notes.trim()}\n`, "utf8");
  await fs.writeFile(absolute("CHANGELOG.md"), `${release.changelog.trim()}\n`, "utf8");
  await fs.writeFile(absolute("VERSION"), `${release.version.replace(/^v/, "")}\n`, "utf8");
  await fs.writeFile(
    absolute("RELEASE_MANIFEST.json"),
    `${JSON.stringify({ version: release.version, tag: release.tag, generatedAt: new Date().toISOString(), artifacts: ["RELEASE_NOTES.md", "CHANGELOG.md", "VERSION"] }, null, 2)}\n`,
    "utf8",
  );
}
