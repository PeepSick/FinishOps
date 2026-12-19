import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";

const mocks = vi.hoisted(() => ({
  root: "",
  verifyFinding: vi.fn(),
  requireWorkspaceUserId: vi.fn(async () => "u1"),
  enterWorkspace: vi.fn(),
}));

vi.mock("../src/lib/target", () => ({ targetRoot: () => mocks.root }));
vi.mock("../src/lib/workspace-context", () => ({
  requireWorkspaceUserId: mocks.requireWorkspaceUserId,
}));
vi.mock("../src/lib/workspace", () => ({ enterWorkspace: mocks.enterWorkspace }));
vi.mock("../src/lib/security/verification-engine", () => ({
  verifyFinding: mocks.verifyFinding,
  applyVerification: (finding: unknown) => finding,
}));

import { POST } from "../src/app/api/security/verify/route";

let tmpDir: string;

function verifyRequest() {
  return new Request("http://localhost/api/security/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ findingId: "f-1", finding: { id: "f-1" } }),
  });
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "security-verify-route-"));
  mocks.root = tmpDir;
  mocks.verifyFinding.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe("POST /api/security/verify source handling", () => {
  it("returns an explicit 500 error when the project source directory cannot be read", async () => {
    const notADirectory = path.join(tmpDir, "not-a-dir");
    await fs.writeFile(notADirectory, "file", "utf8");
    mocks.root = notADirectory;

    const res = await POST(verifyRequest());
    const body = await res.json() as { error?: string };

    expect(res.status).toBe(500);
    expect(body.error).toMatch(/read project source files/i);
    expect(mocks.verifyFinding).not.toHaveBeenCalled();
  });

  it("reads top-level TypeScript sources and passes them to verification", async () => {
    const sourceDir = path.join(tmpDir, "sources");
    await fs.mkdir(sourceDir, { recursive: true });
    await fs.writeFile(path.join(sourceDir, "sample.ts"), "export const ok = true;\n", "utf8");
    mocks.root = sourceDir;
    mocks.verifyFinding.mockResolvedValue(null);

    const res = await POST(verifyRequest());
    expect(res.status).toBe(200);
    expect(mocks.verifyFinding).toHaveBeenCalledWith(
      { id: "f-1" },
      [{ path: "sample.ts", content: "export const ok = true;\n" }],
    );
  });
});
