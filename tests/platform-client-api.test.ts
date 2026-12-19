import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getStatus,
  commitAndPush,
  createIssue,
  listIssues,
  createRelease,
  listReleases,
  detectPlatform,
  PLATFORMS,
  type PlatformKind,
} from "../src/lib/platform-client";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

beforeEach(() => {
  mockFetch.mockReset();
});

function mockJsonResponse(data: unknown) {
  return { json: () => Promise.resolve(data), ok: true };
}

describe("platform-client.ts", () => {
  describe("PLATFORMS", () => {
    it("has 6 platforms", () => {
      expect(PLATFORMS).toHaveLength(6);
    });

    it("includes all expected platforms", () => {
      const kinds = PLATFORMS.map((p) => p.kind);
      expect(kinds).toContain("github");
      expect(kinds).toContain("gitlab");
      expect(kinds).toContain("bitbucket");
      expect(kinds).toContain("azure");
      expect(kinds).toContain("gitea");
      expect(kinds).toContain("forgejo");
    });

    it("each platform has label and cli", () => {
      for (const p of PLATFORMS) {
        expect(p.label).toBeDefined();
        expect(p.cli).toBeDefined();
      }
    });
  });

  describe("getStatus", () => {
    it("calls /api/github with status action", async () => {
      const mockResult = {
        ok: true,
        data: { branch: "main", ahead: 0, behind: 0, dirty: false, staged: [], modified: [], untracked: [] },
        log: [],
      };
      mockFetch.mockResolvedValue(mockJsonResponse(mockResult));

      const result = await getStatus("github");

      expect(mockFetch).toHaveBeenCalledWith("/api/github", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "status", platform: "github" }),
      });
      expect(result.ok).toBe(true);
    });

    it("passes platform parameter", async () => {
      mockFetch.mockResolvedValue(mockJsonResponse({ ok: true, log: [] }));
      await getStatus("gitlab");
      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.platform).toBe("gitlab");
    });
  });

  describe("commitAndPush", () => {
    it("calls /api/github with commit-and-push action", async () => {
      mockFetch.mockResolvedValue(
        mockJsonResponse({ ok: true, data: { hash: "abc123", remote: "origin", branch: "main" }, log: [] }),
      );

      await commitAndPush("fix: test commit", ["file.ts"], "github");

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.action).toBe("commit-and-push");
      expect(body.message).toBe("fix: test commit");
      expect(body.files).toEqual(["file.ts"]);
      expect(body.platform).toBe("github");
    });
  });

  describe("createIssue", () => {
    it("calls /api/github with create-issue action", async () => {
      mockFetch.mockResolvedValue(
        mockJsonResponse({
          ok: true,
          data: { number: 1, title: "Bug", state: "open", labels: [], createdAt: "", url: "" },
          log: [],
        }),
      );

      await createIssue("Bug", "Description", ["bug"], "github");

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.action).toBe("create-issue");
      expect(body.title).toBe("Bug");
      expect(body.body).toBe("Description");
      expect(body.labels).toEqual(["bug"]);
    });
  });

  describe("listIssues", () => {
    it("calls /api/github with list-issues action", async () => {
      mockFetch.mockResolvedValue(mockJsonResponse({ ok: true, data: [], log: [] }));

      await listIssues("open", "gitlab");

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.action).toBe("list-issues");
      expect(body.state).toBe("open");
      expect(body.platform).toBe("gitlab");
    });

    it("defaults to open state", async () => {
      mockFetch.mockResolvedValue(mockJsonResponse({ ok: true, data: [], log: [] }));
      await listIssues();
      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.state).toBe("open");
    });
  });

  describe("createRelease", () => {
    it("calls /api/github with create-release action", async () => {
      mockFetch.mockResolvedValue(
        mockJsonResponse({
          ok: true,
          data: { tag: "v1.0.0", name: "Release", publishedAt: "", url: "", body: "" },
          log: [],
        }),
      );

      await createRelease("v1.0.0", "Release", "Body text", "github");

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.action).toBe("create-release");
      expect(body.tag).toBe("v1.0.0");
      expect(body.name).toBe("Release");
      expect(body.body).toBe("Body text");
    });
  });

  describe("listReleases", () => {
    it("calls /api/github with list-releases action", async () => {
      mockFetch.mockResolvedValue(mockJsonResponse({ ok: true, data: [], log: [] }));

      await listReleases("gitea");

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.action).toBe("list-releases");
      expect(body.platform).toBe("gitea");
    });
  });

  describe("detectPlatform", () => {
    it("returns detected platform", async () => {
      mockFetch.mockResolvedValue(mockJsonResponse({ platform: "github" }));
      const result = await detectPlatform();
      expect(result).toBe("github");
    });

    it("defaults to github when no platform returned", async () => {
      mockFetch.mockResolvedValue(mockJsonResponse({}));
      const result = await detectPlatform();
      expect(result).toBe("github");
    });
  });
});
