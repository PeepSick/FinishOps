import { describe, it, expect } from "vitest";
import {
  PLATFORMS,
  type PlatformKind,
  type GitStatus,
  type Issue,
  type Release,
  type PlatformResult,
} from "../src/lib/platform-client";

describe("platform-client.ts", () => {
  describe("PLATFORMS", () => {
    it("has 6 platforms", () => {
      expect(PLATFORMS).toHaveLength(6);
    });

    it("includes GitHub", () => {
      const github = PLATFORMS.find((p) => p.kind === "github");
      expect(github).toBeDefined();
      expect(github?.label).toBe("GitHub");
      expect(github?.cli).toBe("gh");
    });

    it("includes GitLab", () => {
      const gitlab = PLATFORMS.find((p) => p.kind === "gitlab");
      expect(gitlab).toBeDefined();
      expect(gitlab?.label).toBe("GitLab");
      expect(gitlab?.cli).toBe("glab");
    });

    it("includes Bitbucket", () => {
      const bitbucket = PLATFORMS.find((p) => p.kind === "bitbucket");
      expect(bitbucket).toBeDefined();
      expect(bitbucket?.label).toBe("Bitbucket");
    });

    it("includes Azure DevOps", () => {
      const azure = PLATFORMS.find((p) => p.kind === "azure");
      expect(azure).toBeDefined();
      expect(azure?.label).toBe("Azure DevOps");
    });

    it("includes Gitea", () => {
      const gitea = PLATFORMS.find((p) => p.kind === "gitea");
      expect(gitea).toBeDefined();
      expect(gitea?.label).toBe("Gitea");
      expect(gitea?.cli).toBe("tea");
    });

    it("includes Forgejo", () => {
      const forgejo = PLATFORMS.find((p) => p.kind === "forgejo");
      expect(forgejo).toBeDefined();
      expect(forgejo?.label).toBe("Forgejo");
      expect(forgejo?.cli).toBe("tea");
    });

    it("each platform has required fields", () => {
      for (const platform of PLATFORMS) {
        expect(platform.kind).toBeDefined();
        expect(platform.label).toBeDefined();
        expect(platform.cli).toBeDefined();
      }
    });
  });

  describe("types", () => {
    it("PlatformKind is a valid type", () => {
      const kinds: PlatformKind[] = ["github", "gitlab", "bitbucket", "azure", "gitea", "forgejo"];
      expect(kinds).toHaveLength(6);
    });

    it("GitStatus has required fields", () => {
      const status: GitStatus = {
        branch: "main",
        ahead: 0,
        behind: 0,
        dirty: false,
        staged: [],
        modified: [],
        untracked: [],
      };
      expect(status.branch).toBe("main");
      expect(status.ahead).toBe(0);
      expect(status.behind).toBe(0);
      expect(status.dirty).toBe(false);
    });

    it("Issue has required fields", () => {
      const issue: Issue = {
        number: 1,
        title: "Test Issue",
        state: "open",
        labels: [],
        createdAt: new Date().toISOString(),
        url: "https://github.com/test/issues/1",
      };
      expect(issue.number).toBe(1);
      expect(issue.title).toBe("Test Issue");
      expect(issue.state).toBe("open");
    });

    it("Release has required fields", () => {
      const release: Release = {
        tag: "v1.0.0",
        name: "Release 1.0.0",
        publishedAt: new Date().toISOString(),
        url: "https://github.com/test/releases/tag/v1.0.0",
        body: "Release notes",
      };
      expect(release.tag).toBe("v1.0.0");
      expect(release.name).toBe("Release 1.0.0");
    });

    it("PlatformResult has required fields", () => {
      const result: PlatformResult = {
        ok: true,
        data: {},
        log: [],
      };
      expect(result.ok).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.log).toHaveLength(0);
    });
  });
});
