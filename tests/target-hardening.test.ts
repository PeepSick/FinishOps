/**
 * Missing project directory must not fall back to the server directory, and job queue limits.
 * target/workspace modules are real; DB and queue are fake.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mocks = vi.hoisted(() => {
  const state = { userId: 7, existing: [] as unknown[] };
  const chain = (rows: () => unknown[]) => {
    const c: Record<string, unknown> = {};
    for (const m of ["from", "where", "limit", "values", "set"]) c[m] = () => c;
    c.returning = async () => [{ id: 1 }];
    c.then = (ok: (v: unknown) => unknown) => Promise.resolve(rows()).then(ok);
    return c;
  };
  return {
    state,
    db: {
      select: vi.fn(() => chain(() => state.existing)),
      insert: vi.fn(() => chain(() => [])),
      update: vi.fn(() => chain(() => [])),
      delete: vi.fn(() => chain(() => [])),
    },
    scan: vi.fn(async () => ({ findings: [], fileCount: 0 })),
    createJob: vi.fn(async () => 42),
    resetAll: vi.fn(),
    ensureProject: vi.fn(),
  };
});

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-finishops-user-id": String(mocks.state.userId) }),
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("../src/lib/auth", () => ({
  getSessionUser: async () => ({ id: mocks.state.userId, username: "tester", plan: "pro" }),
}));
vi.mock("../src/lib/platform.server", () => ({ PLATFORMS: [], getStatus: vi.fn(), detectPlatform: vi.fn() }));
vi.mock("../src/db", () => ({ db: mocks.db }));
vi.mock("../src/lib/scanner", () => ({ scanRepository: mocks.scan }));
vi.mock("../src/lib/jobs/store", () => ({
  createJob: mocks.createJob,
  listJobs: async () => [],
  getJob: async () => ({ status: "completed", logs: [] }),
}));
vi.mock("../src/lib/ensure", () => ({
  resetAll: mocks.resetAll,
  ensureProject: mocks.ensureProject,
  findProject: async () => null,
  syncFindings: vi.fn(),
  reconcileTasks: vi.fn(),
}));

import { targetRoot, TargetUnavailableError } from "../src/lib/target";
import { runInWorkspace } from "../src/lib/workspace";
import { __resetAllRateLimitsForTests } from "../src/lib/rate-limit";

let base: string;
let targetFile: string;
const envBefore = { ...process.env };

const select = (userId: number, root: string) =>
  fs.writeFileSync(`${targetFile}.u${userId}`, JSON.stringify({ root, connected: true }));

const req = (url: string, body?: unknown) =>
  new Request(`http://localhost${url}`, body === undefined ? undefined : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeAll(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "target-hard-"));
  targetFile = path.join(base, "target.json");
  process.env.FINISHOPS_TARGET_FILE = targetFile;
  delete process.env.FINISHOPS_TARGET_ROOT;
  select(7, path.join(base, "deleted-project"));
  fs.mkdirSync(path.join(base, "app"));
  select(9, path.join(base, "app"));
});

afterAll(() => {
  process.env = envBefore;
  fs.rmSync(base, { recursive: true, force: true });
});

beforeEach(() => {
  mocks.state.userId = 7;
  mocks.state.existing = [];
  vi.clearAllMocks();
  __resetAllRateLimitsForTests();
});

describe("targetRoot does not fall back to the server directory", () => {
  it("deleted directory, account with no connected project and corrupt record throw errors", () => {
    expect(() => runInWorkspace(7, targetRoot)).toThrow(TargetUnavailableError);
    expect(() => runInWorkspace(8, targetRoot)).toThrow(/No project connected/);
    fs.writeFileSync(`${targetFile}.u10`, "{broken");
    expect(() => runInWorkspace(10, targetRoot)).toThrow(TargetUnavailableError);
    expect(runInWorkspace(9, targetRoot)).toBe(path.join(base, "app"));
  });

  it("self-host: cwd when no selection, error when the selected directory does not exist", () => {
    expect(runInWorkspace(null, targetRoot)).toBe(process.cwd());
    process.env.FINISHOPS_TARGET_ROOT = path.join(base, "nope");
    try {
      expect(() => runInWorkspace(null, targetRoot)).toThrow(TargetUnavailableError);
    } finally {
      delete process.env.FINISHOPS_TARGET_ROOT;
    }
  });
});

type Handler = (r: Request) => Promise<Response>;
// Vite resolves only one level in variable imports; loaders are written explicitly.
const LOADERS: Record<string, () => Promise<unknown>> = {
  "project": () => import("../src/app/api/project/route"),
  "state": () => import("../src/app/api/state/route"),
  "readiness": () => import("../src/app/api/readiness/route"),
  "technical-debt": () => import("../src/app/api/technical-debt/route"),
  "report": () => import("../src/app/api/report/route"),
  "reset": () => import("../src/app/api/reset/route"),
  "deny": () => import("../src/app/api/deny/route"),
  "finish": () => import("../src/app/api/finish/route"),
  "forgotten": () => import("../src/app/api/forgotten/route"),
  "ship-doctor": () => import("../src/app/api/ship-doctor/route"),
  "audit": () => import("../src/app/api/audit/route"),
  "release": () => import("../src/app/api/release/route"),
  "jobs": () => import("../src/app/api/jobs/route"),
  "jobs/poll": () => import("../src/app/api/jobs/poll/route"),
  "github": () => import("../src/app/api/github/route"),
  "security/findings": () => import("../src/app/api/security/findings/route"),
  "security/review": () => import("../src/app/api/security/review/route"),
  "security/verify": () => import("../src/app/api/security/verify/route"),
  "security/accept-risk": () => import("../src/app/api/security/accept-risk/route"),
  "security/resolve": () => import("../src/app/api/security/resolve/route"),
  "migration/discovery": () => import("../src/app/api/migration/discovery/route"),
  "migration/analyze": () => import("../src/app/api/migration/analyze/route"),
  "migration/export": () => import("../src/app/api/migration/export/route"),
};
const ROUTES: [string, "GET" | "POST", unknown?][] = [
  ["project", "GET"], ["state", "GET"], ["readiness", "GET"], ["technical-debt", "GET"],
  ["report", "GET"], ["reset", "POST", {}], ["deny", "POST", {}], ["finish", "POST", {}],
  ["forgotten", "GET"], ["ship-doctor", "GET"], ["audit", "POST", {}],
  ["release", "GET"], ["release", "POST", {}], ["jobs", "POST", { type: "scan" }],
  ["jobs", "POST", { type: "security_review" }], ["jobs/poll", "POST", { jobId: 1 }],
  ["github", "GET"], ["github", "POST", { action: "status" }],
  ["security/findings", "GET"], ["security/review", "POST", {}],
  ["security/verify", "POST", { findingId: "f" }],
  ["security/accept-risk", "POST", { findingId: "f", reason: "r" }],
  ["security/resolve", "POST", { findingId: "f" }],
  ["migration/discovery", "GET"], ["migration/analyze", "GET"], ["migration/export", "GET"],
];

describe("deleted project directory: all endpoints return 409", () => {
  it.each(ROUTES)("%s %s", async (name, method, body) => {
    const route = (await LOADERS[name]()) as Record<string, Handler>;
    const res = await route[method](req(`/api/${name}`, method === "POST" ? body : undefined));
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toMatch(/unavailable/);
    expect(mocks.ensureProject).not.toHaveBeenCalled();
    expect(mocks.resetAll).not.toHaveBeenCalled();
    expect(mocks.createJob).not.toHaveBeenCalled();
    expect(mocks.scan).not.toHaveBeenCalled();
  });

  it("state 409 response carries an empty view for the UI", async () => {
    const route = await import("../src/app/api/state/route");
    const res = await route.GET();
    const body = (await res.json()) as { code: string; snapshot: { connected: boolean } };
    expect(res.status).toBe(409);
    expect(body.code).toBe("TARGET_UNAVAILABLE");
    expect(body.snapshot.connected).toBe(false);
  });
});

describe("ensureProject", () => {
  const actual = () => vi.importActual<typeof import("../src/lib/ensure")>("../src/lib/ensure");

  it("does not delete existing project records when the directory disappears", async () => {
    const { ensureProject } = await actual();
    mocks.state.existing = [{ id: 1, slug: "app", repo: "local/app", userId: 7 }];
    await expect(runInWorkspace(7, ensureProject)).rejects.toThrow(TargetUnavailableError);
    expect(mocks.db.delete).not.toHaveBeenCalled();
  });

  it("no directory is scanned for an account with no connected project", async () => {
    const { ensureProject } = await actual();
    await runInWorkspace(8, ensureProject);
    expect(mocks.scan).not.toHaveBeenCalled();
  });
});

describe("job queue rate limit", () => {
  it("10/min per user; /api/audit uses the same budget", async () => {
    const jobs = await import("../src/app/api/jobs/route");
    const audit = await import("../src/app/api/audit/route");
    mocks.state.userId = 9;
    for (let i = 0; i < 10; i++) {
      expect((await jobs.POST(req("/api/jobs", { type: "scan" }))).status).toBe(202);
    }
    const blocked = await jobs.POST(req("/api/jobs", { type: "benchmark" }));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await audit.POST(req("/api/audit", {}))).status).toBe(429);
    expect(mocks.createJob).toHaveBeenCalledTimes(10);

    mocks.state.userId = 8;
    expect((await jobs.POST(req("/api/jobs", { type: "benchmark" }))).status).toBe(202);
  });
});
