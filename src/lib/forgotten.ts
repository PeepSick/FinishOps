import { targetRoot } from "./target";
import { promises as fs } from "node:fs";
import { execFile as cpExecFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import type { LogLine } from "./types";
import { GIT_SAFETY_ARGS, safeCliEnv, safeGitEnv } from "./git-safety";

const execFileAsync = promisify(cpExecFile);

const now = () => new Date().toTimeString().slice(0, 8);

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(path.join(targetRoot(), filePath));
    return true;
  } catch {
    return false;
  }
}

async function readFileIfExists(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(path.join(targetRoot(), filePath), "utf8");
  } catch {
    return null;
  }
}

export interface ForgottenItem {
  name: string;
  category: "docs" | "release" | "publish" | "announce" | "quality";
  critical: boolean;
  description: string;
  fix?: string;
}

export interface ForgottenWork {
  score: number;
  total: number;
  forgotten: ForgottenItem[];
  completed: string[];
  log: LogLine[];
}

export async function scanForgottenWork(): Promise<ForgottenWork> {
  const log: LogLine[] = [];
  const forgotten: ForgottenItem[] = [];
  const completed: string[] = [];

  log.push({ ts: now(), level: "cmd", msg: "forgotten_work() — SCANNING" });

  // Documentation
  const docFiles: [string, string, boolean][] = [
    ["README.md", "README", true],
    ["CONTRIBUTING.md", "CONTRIBUTING guide", true],
    ["SECURITY.md", "SECURITY policy", true],
    ["CHANGELOG.md", "CHANGELOG", true],
    ["RELEASE_NOTES.md", "Release Notes", false],
    ["LICENSE", "LICENSE", true],
    ["VERSION", "VERSION file", false],
  ];

  for (const [file, name, critical] of docFiles) {
    if (await fileExists(file)) {
      const content = await readFileIfExists(file);
      if (content && content.length > 100) {
        completed.push(name);
      } else {
        forgotten.push({
          name,
          category: "docs",
          critical,
          description: `${name} exists but is incomplete`,
          fix: `Complete the ${name} file`,
        });
      }
    } else {
      forgotten.push({
        name,
        category: "docs",
        critical,
        description: `${name} not found`,
        fix: `Create ${name}`,
      });
    }
  }

  // ADR/RFC/Spec
  const hasAdr = await fileExists("docs/adr");
  if (!hasAdr) {
    forgotten.push({
      name: "Architecture Decision Records",
      category: "docs",
      critical: false,
      description: "No docs/adr/ directory found",
      fix: "Create docs/adr/ with ADR-001.md",
    });
  } else {
    completed.push("ADR");
  }

  const hasRfc = await fileExists("docs/rfc");
  if (!hasRfc) {
    forgotten.push({
      name: "Request for Comments",
      category: "docs",
      critical: false,
      description: "No docs/rfc/ directory found",
      fix: "Create docs/rfc/ with RFC-001.md",
    });
  } else {
    completed.push("RFC");
  }

  // Release — run git tag + gh release in parallel
  const [hasTags, hasGitHubRelease] = await Promise.all([
    (async () => {
      try {
        const { stdout } = await execFileAsync("git", [...GIT_SAFETY_ARGS, "tag", "--sort=-version:refname"], {
          cwd: targetRoot(),
          timeout: 15_000,
          encoding: "utf8",
          env: safeGitEnv(),
          maxBuffer: 1024 * 1024,
        });
        return stdout.trim().length > 0;
      } catch {
        return false;
      }
    })(),
    (async () => {
      try {
        const { stdout } = await execFileAsync("gh", ["release", "list", "--limit", "1"], {
          cwd: targetRoot(),
          timeout: 10_000,
          encoding: "utf8",
          env: safeCliEnv(),
          maxBuffer: 1024 * 1024,
        });
        return stdout.trim().length > 0;
      } catch {
        return false;
      }
    })(),
  ]);

  if (!hasTags) {
    forgotten.push({
      name: "Release Tag",
      category: "release",
      critical: true,
      description: "No release tags found",
      fix: "Create a release tag (git tag v1.0.0)",
    });
  } else {
    completed.push("Release Tag");
  }

  if (!hasGitHubRelease) {
    forgotten.push({
      name: "GitHub Release",
      category: "release",
      critical: true,
      description: "No GitHub releases found",
      fix: "Create a GitHub release",
    });
  } else {
    completed.push("GitHub Release");
  }

  // Publish
  if (await fileExists("package.json")) {
    const pkg = JSON.parse((await readFileIfExists("package.json")) || "{}");
    if (pkg.name && !pkg.private) {
      forgotten.push({
        name: "npm Publish",
        category: "publish",
        critical: false,
        description: "Package is not marked as private but may not be published",
        fix: "Run npm publish or mark as private",
      });
    }
  }

  if (await fileExists("Dockerfile")) {
    forgotten.push({
      name: "Docker Image",
      category: "publish",
      critical: false,
      description: "Dockerfile exists but no published image detected",
      fix: "Build and push Docker image",
    });
  }

  // Announce
  if (await fileExists("docs")) {
    const hasWiki = await fileExists("docs/wiki") || await fileExists("docs/guides");
    if (!hasWiki) {
      forgotten.push({
        name: "Wiki/Documentation",
        category: "announce",
        critical: false,
        description: "No wiki or guides directory found",
        fix: "Create docs/guides/ with user documentation",
      });
    } else {
      completed.push("Wiki");
    }
  }

  // Quality
  const hasScreenshots = await fileExists("screenshots") || await fileExists("docs/screenshots");
  if (!hasScreenshots) {
    forgotten.push({
      name: "Screenshots",
      category: "quality",
      critical: false,
      description: "No screenshots found",
      fix: "Add screenshots to docs/screenshots/",
    });
  } else {
    completed.push("Screenshots");
  }

  const hasRoadmap = await fileExists("ROADMAP.md") || await fileExists("docs/ROADMAP.md");
  if (!hasRoadmap) {
    forgotten.push({
      name: "Roadmap",
      category: "docs",
      critical: false,
      description: "No ROADMAP.md found",
      fix: "Create ROADMAP.md with project timeline",
    });
  } else {
    completed.push("Roadmap");
  }

  const total = forgotten.length + completed.length;
  const score = total > 0 ? Math.round((completed.length / total) * 100) : 0;

  log.push({ ts: now(), level: score >= 70 ? "done" : "warn", msg: `forgotten_work: ${forgotten.length} items forgotten, ${completed.length} completed` });

  return {
    score,
    total,
    forgotten,
    completed,
    log,
  };
}
