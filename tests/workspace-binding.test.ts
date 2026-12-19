import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Regression tests: hosted/per-user workspace binding and the nested-copy bug
 * in folder uploads.
 *
 * BUG 2 (request context): in a Next.js route handler, the context from
 * `enterWorkspace(user.id)` called inside `getSessionUser()` did not carry over to the handler;
 * the request was treated as `userId = null` (legacy/self-host). Result: `POST /api/project`
 * wrote the target to `data/target.json` and did not update `data/targets/1.json`.
 * Here `getSessionUser` is mocked WITHOUT setting the context (real
 * runtime behavior); the route handler itself must call `enterWorkspace`.
 *
 * BUG 1 (nested copy): in webkitdirectory uploads, file names come as
 * "<top-folder>/<path>"; because the route did not drop this prefix from the path,
 * files were written nested under `.workspaces/<user>/<project>/<project>/...`,
 * and the target root became the empty-looking top folder. Tests use real temporary
 * directories (without DB or network) to verify files are written directly to the root and the target
 * file is written for the session owner.
 */

const ORIGINAL_CWD = process.cwd();

const { mockGetSessionUser, mockResetAll } = vi.hoisted(() => ({
  mockGetSessionUser: vi.fn(),
  mockResetAll: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getSessionUser: mockGetSessionUser,
}));

vi.mock("@/lib/ensure", () => ({
  resetAll: mockResetAll,
}));

const USER_ID = 7;
const SESSION = { id: USER_ID, username: "tester", plan: "free", createdAt: new Date() };

let tmp: string;
let projectDir: string;
let sourceDir: string;
let targetFile: string;
const savedEnv: Record<string, string | undefined> = {};
const ENV_KEYS = ["FINISHOPS_TARGET_FILE", "FINISHOPS_TARGET_ROOT", "FINISHOPS_LOCAL_ROOTS"];

function freshRoute<T = typeof import("../src/app/api/project/route")>(rel: string): Promise<T> {
  vi.resetModules();
  return import(rel) as Promise<T>;
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "finishops-wsbind-"));
  projectDir = path.join(tmp, "app"); // "server cwd" (data/, .workspaces/ are written here)
  sourceDir = path.join(tmp, "source"); // local allowed source directory
  fs.mkdirSync(projectDir, { recursive: true });
  fs.mkdirSync(sourceDir, { recursive: true });
  fs.writeFileSync(path.join(sourceDir, "README.md"), "# demo\n");
  process.chdir(projectDir);
  for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
  targetFile = path.join(projectDir, "data", "target.json");
  process.env.FINISHOPS_TARGET_FILE = targetFile;
  delete process.env.FINISHOPS_TARGET_ROOT;
  process.env.FINISHOPS_LOCAL_ROOTS = sourceDir;
  mockGetSessionUser.mockReset();
  mockGetSessionUser.mockResolvedValue(SESSION);
  mockResetAll.mockReset();
  mockResetAll.mockResolvedValue(undefined);
  vi.resetModules();
});

afterEach(() => {
  process.chdir(ORIGINAL_CWD);
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("POST /api/project: target is written to the session owner's file (BUG 2)", () => {
  it("updates data/targets/<userId>, not legacy data/target.json, and resetAll runs in the owner's context", async () => {
    const route = await freshRoute("../src/app/api/project/route");
    // Same (fresh) workspace module instance as the route.
    const workspace = await import("../src/lib/workspace");

    // The getSessionUser mock deliberately does NOT set context: as in real Next
    // behavior, the handler itself must set it.
    expect(workspace.currentUserId()).toBe(null);

    let resetSeenUserId: number | null | undefined;
    mockResetAll.mockImplementation(() => {
      resetSeenUserId = workspace.currentUserId();
    });

    const res = await route.POST(
      new Request("http://localhost/api/project", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source: sourceDir }),
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { ok?: boolean; root?: string };
    expect(data.ok).toBe(true);
    expect(fs.realpathSync(data.root as string)).toBe(fs.realpathSync(sourceDir));

    // The owner's target file must be written...
    const userFile = workspace.targetFileFor(USER_ID); // `${targetFile}.u7`
    expect(fs.existsSync(userFile)).toBe(true);
    const saved = JSON.parse(fs.readFileSync(userFile, "utf8")) as { root: string; connected: boolean };
    expect(fs.realpathSync(saved.root)).toBe(fs.realpathSync(sourceDir));
    expect(saved.connected).toBe(true);

    // ...while the legacy file must not be created.
    expect(fs.existsSync(targetFile)).toBe(false);

    // When resetAll is called, the context must be the session owner.
    expect(mockResetAll).toHaveBeenCalledTimes(1);
    expect(resetSeenUserId).toBe(USER_ID);
  });

  it("GET /api/project returns the user's target for the same session", async () => {
    const route = await freshRoute("../src/app/api/project/route");
    const workspace = await import("../src/lib/workspace");

    fs.mkdirSync(path.dirname(targetFile), { recursive: true });
    fs.writeFileSync(
      workspace.targetFileFor(USER_ID),
      JSON.stringify({ root: sourceDir, connected: true }),
    );

    const res = await route.GET();
    expect(res.status).toBe(200);
    const data = (await res.json()) as { root?: string | null; connected?: boolean };
    expect(data.connected).toBe(true);
    expect(fs.realpathSync(data.root as string)).toBe(fs.realpathSync(sourceDir));
  });

  it("returns 401 and does not write the target file without a session", async () => {
    mockGetSessionUser.mockResolvedValue(null);
    const route = await freshRoute("../src/app/api/project/route");

    const res = await route.POST(
      new Request("http://localhost/api/project", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source: sourceDir }),
      }),
    );
    expect(res.status).toBe(401);
    expect(fs.existsSync(targetFile)).toBe(false);
    expect(fs.existsSync(`${targetFile}.u${USER_ID}`)).toBe(false);
  });
});

describe("POST /api/project/upload: no nested copy is created (BUG 1)", () => {
  function uploadForm(entries: Record<string, string>): FormData {
    const fd = new FormData();
    for (const [rel, content] of Object.entries(entries)) {
      fd.append(rel, new File([content], path.basename(rel), { type: "text/plain" }), rel);
    }
    return fd;
  }

  it("drops the webkitdirectory prefix (finishops-oss/...); files are written directly to the project root", async () => {
    const route = await freshRoute("../src/app/api/project/upload/route");

    const res = await route.POST(
      new Request("http://localhost/api/project/upload", {
        method: "POST",
        body: uploadForm({
          "finishops-oss/README.md": "# readme\n",
          "finishops-oss/CHANGELOG.md": "changes\n",
          "finishops-oss/Dockerfile": "FROM node:22\n",
          "finishops-oss/src/index.ts": "export const x = 1;\n",
          "finishops-oss/.gitignore": "node_modules/\n",
        }),
      }) as unknown as Parameters<typeof route.POST>[0],
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { ok?: boolean; root?: string; files?: number };
    expect(data.ok).toBe(true);
    expect(data.files).toBe(5);

    // PROJECT folder under the per-user workspace directory:
    const base = path.join(projectDir, ".workspaces", `u${USER_ID}`, "finishops-oss");
    expect(fs.realpathSync(data.root as string)).toBe(fs.realpathSync(base));

    // Files must be at the correct level, in the root.
    for (const f of ["README.md", "CHANGELOG.md", "Dockerfile", ".gitignore", "src/index.ts"]) {
      expect(fs.existsSync(path.join(base, f))).toBe(true);
    }
    // No nested copy must be created.
    expect(fs.existsSync(path.join(base, "finishops-oss"))).toBe(false);

    // The target file must be written for the session owner (BUG 2 upload leg).
    const userFile = path.join(projectDir, "data", "target.json") + `.u${USER_ID}`;
    expect(fs.existsSync(userFile)).toBe(true);
    const saved = JSON.parse(fs.readFileSync(userFile, "utf8")) as { root: string };
    expect(fs.realpathSync(saved.root)).toBe(fs.realpathSync(base));
    expect(fs.existsSync(path.join(projectDir, "data", "target.json"))).toBe(false);
  });

  it("paths without a top-folder prefix (plain file names) are written as-is", async () => {
    const route = await freshRoute("../src/app/api/project/upload/route");
    const res = await route.POST(
      new Request("http://localhost/api/project/upload", {
        method: "POST",
        body: uploadForm({ "README.md": "# flat\n", "index.ts": "export {};\n" }),
      }) as unknown as Parameters<typeof route.POST>[0],
    );
    expect(res.status).toBe(200);
    const base = path.join(projectDir, ".workspaces", `u${USER_ID}`, "uploaded-project");
    expect(fs.existsSync(path.join(base, "README.md"))).toBe(true);
    expect(fs.existsSync(path.join(base, "index.ts"))).toBe(true);
  });

  it("an unsafe top folder (..) is not dropped as a prefix; the path is rejected", async () => {
    const route = await freshRoute("../src/app/api/project/upload/route");
    const res = await route.POST(
      new Request("http://localhost/api/project/upload", {
        method: "POST",
        body: uploadForm({ "../evil.txt": "x\n" }),
      }) as unknown as Parameters<typeof route.POST>[0],
    );
    // No valid file was written → 400; no escape outside .workspaces.
    expect(res.status).toBe(400);
    expect(fs.existsSync(path.join(tmp, "evil.txt"))).toBe(false);
    expect(fs.existsSync(path.join(projectDir, "evil.txt"))).toBe(false);
  });

  it("returns 401 and writes no file without a session", async () => {
    mockGetSessionUser.mockResolvedValue(null);
    const route = await freshRoute("../src/app/api/project/upload/route");
    const res = await route.POST(
      new Request("http://localhost/api/project/upload", {
        method: "POST",
        body: uploadForm({ "finishops-oss/README.md": "x\n" }),
      }) as unknown as Parameters<typeof route.POST>[0],
    );
    expect(res.status).toBe(401);
    expect(fs.existsSync(path.join(projectDir, ".workspaces"))).toBe(false);
  });
});

describe("stripUploadTopFolder (birim)", () => {
  it("drops the top-folder prefix (forward and back slash)", async () => {
    const { stripUploadTopFolder } = await import("../src/lib/upload-path");
    expect(stripUploadTopFolder("finishops-oss/README.md", "finishops-oss")).toBe("README.md");
    expect(stripUploadTopFolder("finishops-oss/src/a/b.ts", "finishops-oss")).toBe("src/a/b.ts");
    expect(stripUploadTopFolder("finishops-oss\\src\\a.ts", "finishops-oss")).toBe("src\\a.ts");
  });

  it("does not change the path if there is no prefix, it does not match, or the top name is unsafe", async () => {
    const { stripUploadTopFolder } = await import("../src/lib/upload-path");
    expect(stripUploadTopFolder("README.md", "finishops-oss")).toBe("README.md");
    expect(stripUploadTopFolder("other/README.md", "finishops-oss")).toBe("other/README.md");
    expect(stripUploadTopFolder("../evil", null)).toBe("../evil");
    expect(stripUploadTopFolder("..\\evil", null)).toBe("..\\evil");
  });

  it("the stripped path stays inside base (with safeUploadDestination)", async () => {
    const { stripUploadTopFolder } = await import("../src/lib/upload-path");
    const { safeUploadDestination, isInside } = await import("../src/lib/fs-safety");
    const base = path.join(tmp, "base");
    fs.mkdirSync(base, { recursive: true });
    const rel = stripUploadTopFolder("finishops-oss/src/index.ts", "finishops-oss");
    const dest = safeUploadDestination(base, rel);
    expect(dest).not.toBeNull();
    expect(isInside(dest as string, base)).toBe(true);
    expect(dest).toBe(path.join(base, "src", "index.ts"));
  });
});
