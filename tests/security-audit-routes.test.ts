import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  resetAll: vi.fn(),
  proGate: vi.fn(),
  createJob: vi.fn(),
  requireWorkspaceUserId: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/ensure", () => ({ resetAll: mocks.resetAll }));
vi.mock("@/lib/license", () => ({ proGate: mocks.proGate }));
vi.mock("@/lib/jobs/store", () => ({ createJob: mocks.createJob }));
vi.mock("@/lib/workspace-context", () => ({ requireWorkspaceUserId: mocks.requireWorkspaceUserId }));

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_CWD = process.cwd();
const tempDirs: string[] = [];

let projectDir: string;
let targetFile: string;

function mkTemp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function uploadForm(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [rel, content] of Object.entries(entries)) {
    fd.append(rel, new File([content], path.basename(rel), { type: "text/plain" }), rel);
  }
  return fd;
}

beforeEach(() => {
  projectDir = mkTemp("fo-route-cwd-");
  process.chdir(projectDir);
  targetFile = path.join(projectDir, "data", "target.json");
  process.env.FINISHOPS_TARGET_FILE = targetFile;
  delete process.env.FINISHOPS_TARGET_ROOT;
  process.env.FINISHOPS_LOCAL_ROOTS = "";
  process.env.FINISHOPS_CREDENTIALS_FILE = path.join(projectDir, "data", "git-credentials.json");
  process.env.FINISHOPS_SECRET_KEY_FILE = path.join(projectDir, "data", "secret.key");
  delete process.env.FINISHOPS_SECRET_KEY;

  mocks.getSessionUser.mockReset();
  mocks.resetAll.mockReset();
  mocks.proGate.mockReset();
  mocks.createJob.mockReset();
  mocks.requireWorkspaceUserId.mockReset();
  mocks.createJob.mockResolvedValue(101);
  mocks.requireWorkspaceUserId.mockResolvedValue(7);
  mocks.getSessionUser.mockResolvedValue({
    id: 7,
    username: "tester",
    plan: "pro",
    createdAt: new Date(),
  });
  mocks.resetAll.mockResolvedValue(undefined);
  mocks.proGate.mockResolvedValue(null);
  vi.resetModules();
});

afterEach(() => {
  process.chdir(ORIGINAL_CWD);
  process.env = { ...ORIGINAL_ENV };
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("upload security", () => {
  it("an upload containing a .git directory is rejected entirely; no file is written", async () => {
    const route = await import("../src/app/api/project/upload/route");
    const res = await route.POST(
      new Request("http://localhost/api/project/upload", {
        method: "POST",
        body: uploadForm({
          "proj/README.md": "# ok\n",
          "proj/.git/hooks/pre-commit": "#!/bin/sh\necho pwned\n",
        }),
      }) as never,
    );
    expect(res.status).toBe(400);
    const base = path.join(projectDir, ".workspaces", "u7", "proj");
    expect(fs.existsSync(base)).toBe(false);
  });

  it("if even one file path is a traversal, the whole request is rejected (no partial writes)", async () => {
    const route = await import("../src/app/api/project/upload/route");
    const res = await route.POST(
      new Request("http://localhost/api/project/upload", {
        method: "POST",
        body: uploadForm({
          "proj/README.md": "# ok\n",
          "proj/../evil.txt": "evil\n",
        }),
      }) as never,
    );
    expect(res.status).toBe(400);
    const base = path.join(projectDir, ".workspaces", "u7", "proj");
    expect(fs.existsSync(base)).toBe(false);
    expect(fs.existsSync(path.join(projectDir, ".workspaces", "u7", "evil.txt"))).toBe(false);
  });

  it("returns 413 before parsing the body when Content-Length exceeds the limit", async () => {
    const route = await import("../src/app/api/project/upload/route");
    const res = await route.POST(
      new Request("http://localhost/api/project/upload", {
        method: "POST",
        headers: { "content-length": String(300 * 1024 * 1024) },
      }) as never,
    );
    expect(res.status).toBe(413);
    expect(fs.existsSync(path.join(projectDir, ".workspaces"))).toBe(false);
  });
});

describe("project route: repository address and token leakage", () => {
  it("rejects dangerous protocols, leading - and URL userinfo; token does not fall into the response", async () => {
    const route = await import("../src/app/api/project/route");
    const badSources = [
      "--upload-pack=touch /tmp/pwn",
      "-uorig",
      "file:///etc/passwd",
      "ext::sh -c id",
      "ssh://git@github.com/org/repo.git",
      "http://github.com/org/repo.git",
      "https://alice:ghp_route_secret_token@github.com/org/repo.git",
    ];
    for (const source of badSources) {
      const res = await route.POST(
        new Request("http://localhost/api/project", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ source }),
        }),
      );
      expect(res.status, source).toBe(400);
      const text = await res.text();
      expect(text).not.toContain("ghp_route_secret_token");
    }
    expect(fs.existsSync(path.join(projectDir, ".workspaces"))).toBe(false);
  });
});

describe("project/token route: input validation, rate limit, no token in response", () => {
  it("writes a valid token; GET/POST responses do not return the token value", async () => {
    const route = await import("../src/app/api/project/token/route");
    const token = "ghp_token_route_secret";
    const post = await route.POST(
      new Request("http://localhost/api/project/token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ github: token }),
      }),
    );
    expect(post.status).toBe(200);
    const postText = await post.text();
    expect(postText).not.toContain(token);
    expect(JSON.parse(postText)).toEqual({ ok: true, github: true, gitlab: false });

    const get = await route.GET();
    const getText = await get.text();
    expect(getText).not.toContain(token);
    expect(JSON.parse(getText)).toEqual({ github: true, gitlab: false, locked: false });
  });

  it("a token with CRLF/control characters or a non-string is rejected with 400", async () => {
    const route = await import("../src/app/api/project/token/route");
    for (const payload of [
      { github: "abc\r\nX-Injected: 1" },
      { gitlab: "token with space" },
      { github: 12345 },
      { gitlab: { token: "x" } },
    ]) {
      const res = await route.POST(
        new Request("http://localhost/api/project/token", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }),
      );
      expect(res.status, JSON.stringify(payload)).toBe(400);
    }
  });

  it("returns 429 + Retry-After when the per-user per-minute token write budget of 20 is exceeded", async () => {
    const route = await import("../src/app/api/project/token/route");
    for (let i = 0; i < 20; i++) {
      const res = await route.POST(
        new Request("http://localhost/api/project/token", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({}),
        }),
      );
      expect(res.status).toBe(200);
    }
    const blocked = await route.POST(
      new Request("http://localhost/api/project/token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
  });
});

describe("project/ls: allowlist ve symlink", () => {
  it("lists real directories inside the allowlist, does not show symlinks, and rejects outside paths with 403", async () => {
    const root = mkTemp("fo-ls-root-");
    const outside = mkTemp("fo-ls-outside-");
    fs.mkdirSync(path.join(root, "real-dir"));
    process.env.FINISHOPS_LOCAL_ROOTS = root;
    let linked = false;
    try {
      fs.symlinkSync(outside, path.join(root, "link-dir"), process.platform === "win32" ? "junction" : "dir");
      linked = true;
    } catch {
      /* junction izni yoksa */
    }
    const route = await import("../src/app/api/project/ls/route");
    const res = await route.GET(
      new Request(`http://localhost/api/project/ls?path=${encodeURIComponent(root)}`),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { dirs: string[] };
    expect(data.dirs).toEqual(["real-dir"]);
    if (linked) expect(data.dirs).not.toContain("link-dir");

    const denied = await route.GET(
      new Request(`http://localhost/api/project/ls?path=${encodeURIComponent(outside)}`),
    );
    expect(denied.status).toBe(403);
  });
});

describe("jobs route: client script/root injection", () => {
  // User 7 has a connected project: scan/review without a connected project now returns 409.
  beforeEach(() => {
    fs.mkdirSync(path.dirname(targetFile), { recursive: true });
    fs.writeFileSync(`${targetFile}.u7`, JSON.stringify({ root: projectDir, connected: true }));
  });

  it("benchmark script and scan root input are ignored; createJob receives clean input", async () => {
    const route = await import("../src/app/api/jobs/route");
    for (const payload of [
      { type: "benchmark", input: { script: ".workspaces/u7/evil.ts" } },
      { type: "scan", input: { root: "/etc" } },
    ]) {
      const res = await route.POST(
        new Request("http://localhost/api/jobs", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }),
      );
      expect(res.status).toBe(202);
    }
    expect(mocks.createJob).toHaveBeenNthCalledWith(1, "benchmark", {}, 7);
    expect(mocks.createJob).toHaveBeenNthCalledWith(2, "scan", {}, 7);
  });

  it("security_review accepts only a valid mode and string reviewers", async () => {
    const route = await import("../src/app/api/jobs/route");
    const bad = await route.POST(
      new Request("http://localhost/api/jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "security_review", input: { mode: "evil" } }),
      }),
    );
    expect(bad.status).toBe(400);

    const ok = await route.POST(
      new Request("http://localhost/api/jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "security_review", input: { mode: "quick", reviewers: ["claude", 123] } }),
      }),
    );
    expect(ok.status).toBe(202);
    expect(mocks.createJob).toHaveBeenCalledWith("security_review", { mode: "quick", reviewers: ["claude"] }, 7);
  });
});
