import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";

const mocks = vi.hoisted(() => ({
  root: "",
  createJob: vi.fn(async () => 42),
  requireWorkspaceUserId: vi.fn(async () => 7),
  enterWorkspace: vi.fn(),
}));

vi.mock("../src/lib/target", () => ({ targetRoot: () => mocks.root, isTargetConnected: () => true }));
vi.mock("../src/lib/workspace-context", () => ({ requireWorkspaceUserId: mocks.requireWorkspaceUserId }));
vi.mock("../src/lib/workspace", () => ({ enterWorkspace: mocks.enterWorkspace }));
vi.mock("../src/lib/jobs/store", () => ({ createJob: mocks.createJob }));

import { GET as discoveryGet } from "../src/app/api/migration/discovery/route";
import { GET as analyzeGet, POST as analyzePost } from "../src/app/api/migration/analyze/route";
import { GET as exportGet, POST as exportPost } from "../src/app/api/migration/export/route";
import { POST as benchmarkPost } from "../src/app/api/migration/benchmark/route";
import { parseMigrationRequest, requestFromSearchParams } from "../src/lib/migration/http";

let tempRoot: string;

beforeAll(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "migration-api-"));
  await fs.writeFile(
    path.join(tempRoot, "package.json"),
    JSON.stringify({ name: "api-sample", version: "1.0.0", scripts: { test: "vitest run" } }, null, 2),
    "utf8",
  );
  await fs.writeFile(path.join(tempRoot, "index.js"), "export const ok = true;\n", "utf8");
  await fs.writeFile(path.join(tempRoot, "README.md"), "# API Sample\n\nSmall working app.\n", "utf8");
  mocks.root = tempRoot;
});

afterAll(async () => {
  if (tempRoot) await fs.rm(tempRoot, { recursive: true, force: true });
});

beforeEach(() => {
  mocks.createJob.mockClear();
  mocks.requireWorkspaceUserId.mockClear();
  mocks.enterWorkspace.mockClear();
});

function jsonRequest(url: string, body: unknown) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Migration Advisor API routes", () => {
  it("validates request bodies and never accepts a client-supplied root path", () => {
    expect(parseMigrationRequest({ root: "/etc", targetTechnology: "Go" })).toEqual({
      ok: true,
      request: {
        targetTechnology: "Go",
        currentTechnology: null,
        targetCategory: null,
        analysisDepth: "standard",
        includeBenchmarkPlan: undefined,
        includePocPlan: undefined,
        approveBenchmarkRun: false,
        approveExternalTransfer: false,
        preservePublicApi: undefined,
        constraints: undefined,
      },
    });
    expect(parseMigrationRequest({ targetCategory: "not-a-category" }).ok).toBe(false);
    expect(parseMigrationRequest([]).ok).toBe(false);
    expect(requestFromSearchParams(new URLSearchParams("target=Rust&analysisDepth=deep")).targetTechnology).toBe("Rust");
  });

  it("serves discovery and analysis with the active workspace target", async () => {
    const discovery = await discoveryGet();
    const discoveryBody = await discovery.json() as { repository?: { fileCount?: number }; safety?: { readOnly?: boolean } };
    expect(discovery.status).toBe(200);
    expect(discoveryBody.repository?.fileCount).toBeGreaterThan(0);
    expect(discoveryBody.safety?.readOnly).toBe(true);

    const analyze = await analyzePost(jsonRequest("http://localhost/api/migration/analyze", { targetTechnology: "Go" }));
    const body = await analyze.json() as { recommendation?: { decision?: string; releaseBlocker?: boolean }; comparison?: { alternatives?: unknown[] } };
    expect(analyze.status).toBe(200);
    expect(["STAY", "STAY_AND_OPTIMIZE", "INSUFFICIENT_EVIDENCE"]).toContain(body.recommendation?.decision);
    expect(body.recommendation?.releaseBlocker).toBe(false);
    expect(body.comparison?.alternatives).toHaveLength(5);

    const query = await analyzeGet(new Request("http://localhost/api/migration/analyze?targetTechnology=Go"));
    expect(query.status).toBe(200);
  });

  it("returns explicit 400 errors for malformed analysis input", async () => {
    const badJson = await analyzePost(new Request("http://localhost/api/migration/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    }));
    expect(badJson.status).toBe(400);
    const badCategory = await analyzePost(jsonRequest("http://localhost/api/migration/analyze", { targetCategory: "bogus" }));
    expect(badCategory.status).toBe(400);
    const badDepth = await analyzePost(jsonRequest("http://localhost/api/migration/analyze", { analysisDepth: "forever" }));
    expect(badDepth.status).toBe(400);
  });

  it("exports Markdown and JSON attachments and rejects invalid formats", async () => {
    const md = await exportGet(new Request("http://localhost/api/migration/export?format=markdown&targetTechnology=Go"));
    expect(md.status).toBe(200);
    expect(md.headers.get("content-type")).toContain("text/markdown");
    expect(md.headers.get("content-disposition")).toContain("finishops-migration-raporu.md");
    const mdText = await md.text();
    expect(mdText).toMatch(/^#\s+/m);
    expect(mdText).toContain("Decision:");

    const jsonRes = await exportPost(jsonRequest("http://localhost/api/migration/export?format=json", { targetTechnology: "Go" }));
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.headers.get("content-disposition")).toContain("finishops-migration-raporu.json");
    const parsed = JSON.parse(await jsonRes.text()) as { schemaVersion?: string };
    expect(parsed.schemaVersion).toBe("1.0");

    const invalid = await exportGet(new Request("http://localhost/api/migration/export?format=pdf"));
    expect(invalid.status).toBe(400);
  });

  it("requires explicit approval before queueing the safe benchmark job", async () => {
    const rejected = await benchmarkPost(jsonRequest("http://localhost/api/migration/benchmark", { approve: false }));
    expect(rejected.status).toBe(400);
    const rejectedBody = await rejected.json() as { approved?: boolean; approvalStatus?: string; jobId?: number | null };
    expect(rejectedBody.approved).toBe(false);
    expect(rejectedBody.approvalStatus).toBe("declined");
    expect(rejectedBody.jobId).toBeNull();
    expect(mocks.createJob).not.toHaveBeenCalled();

    const accepted = await benchmarkPost(jsonRequest("http://localhost/api/migration/benchmark", { approve: true, targetTechnology: "Rust" }));
    expect(accepted.status).toBe(202);
    const acceptedBody = await accepted.json() as { approved?: boolean; jobId?: number; status?: string; approvalStatus?: string };
    expect(acceptedBody.approved).toBe(true);
    expect(acceptedBody.jobId).toBe(42);
    expect(acceptedBody.status).toBe("pending");
    expect(acceptedBody.approvalStatus).toBe("approved");
    expect(mocks.createJob).toHaveBeenCalledWith("benchmark", {}, 7);
  });
});
