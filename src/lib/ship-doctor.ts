import { targetRoot } from "./target";
import { execFile as cpExecFile } from "node:child_process";
import { promisify } from "node:util";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { LogLine } from "./types";
import { GIT_SAFETY_ARGS, safeGitEnv } from "./git-safety";

const execFile = promisify(cpExecFile);

const now = () => new Date().toTimeString().slice(0, 8);

async function git(args: string[]): Promise<string> {
  try {
    const { stdout, stderr } = await execFile("git", [...GIT_SAFETY_ARGS, ...args], {
      cwd: targetRoot(),
      timeout: 30_000,
      env: safeGitEnv(),
      maxBuffer: 1024 * 1024,
    });
    return (stdout || stderr || "").trim();
  } catch {
    return "";
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(path.join(targetRoot(), filePath));
    return true;
  } catch {
    return false;
  }
}

export interface ShipDiagnosis {
  healthy: boolean;
  score: number;
  checks: ShipCheck[];
  commitsSinceRelease: number;
  lastReleaseTag: string | null;
  lastReleaseDate: string | null;
  daysSinceRelease: number;
  log: LogLine[];
}

export interface ShipCheck {
  name: string;
  status: "pass" | "warn" | "fail" | "missing";
  message: string;
  details?: string;
}

export async function diagnoseShip(): Promise<ShipDiagnosis> {
  const log: LogLine[] = [];
  const checks: ShipCheck[] = [];
  let score = 100;

  log.push({ ts: now(), level: "cmd", msg: "ship_doctor() — HEALTH CHECK" });

  // 1. Check for git tags (releases)
  const tags = await git(["tag", "--sort=-version:refname"]);
  const latestTag = tags.split("\n")[0] || null;
  let commitsSinceRelease = 0;
  let daysSinceRelease = 0;
  let lastReleaseDate: string | null = null;

  if (latestTag) {
    log.push({ ts: now(), level: "info", msg: `latest tag: ${latestTag}` });
    const commitCount = await git(["rev-list", `${latestTag}..HEAD`, "--count"]);
    commitsSinceRelease = parseInt(commitCount) || 0;

    const tagDate = await git(["log", "-1", "--format=%ci", latestTag]);
    if (tagDate) {
      lastReleaseDate = tagDate;
      const diff = Date.now() - new Date(tagDate).getTime();
      daysSinceRelease = Math.floor(diff / (1000 * 60 * 60 * 24));
    }

    if (commitsSinceRelease > 50) {
      checks.push({
        name: "Commits Since Release",
        status: "fail",
        message: `You have ${commitsSinceRelease} commits since the last release`,
        details: `Last release: ${latestTag} (${daysSinceRelease} days ago)`,
      });
      score -= 25;
    } else if (commitsSinceRelease > 20) {
      checks.push({
        name: "Commits Since Release",
        status: "warn",
        message: `${commitsSinceRelease} commits since last release`,
        details: `Consider releasing soon`,
      });
      score -= 10;
    } else {
      checks.push({
        name: "Commits Since Release",
        status: "pass",
        message: `${commitsSinceRelease} commits since last release`,
      });
    }
  } else {
    checks.push({
      name: "No Release Tag",
      status: "fail",
      message: "No release tags found in repository",
      details: "Create a release tag to track versions",
    });
    score -= 30;
    log.push({ ts: now(), level: "warn", msg: "no release tags found" });
  }

  // 2. Check for CHANGELOG.md
  const hasChangelog = await fileExists("CHANGELOG.md");
  if (hasChangelog) {
    const content = await fs.readFile(path.join(targetRoot(), "CHANGELOG.md"), "utf8");
    if (content.length < 100) {
      checks.push({
        name: "CHANGELOG.md",
        status: "warn",
        message: "CHANGELOG exists but is too short",
        details: `${content.length} bytes — expected more`,
      });
      score -= 5;
    } else {
      checks.push({ name: "CHANGELOG.md", status: "pass", message: "CHANGELOG is complete" });
    }
  } else {
    checks.push({
      name: "CHANGELOG.md",
      status: "missing",
      message: "CHANGELOG.md not found",
    });
    score -= 10;
  }

  // 3. Check for VERSION file
  const hasVersion = await fileExists("VERSION");
  if (hasVersion) {
    const version = await fs.readFile(path.join(targetRoot(), "VERSION"), "utf8");
    checks.push({
      name: "VERSION",
      status: "pass",
      message: `Version: ${version.trim()}`,
    });
  } else {
    checks.push({
      name: "VERSION",
      status: "missing",
      message: "VERSION file not found",
    });
    score -= 5;
  }

  // 4. Check for RELEASE_NOTES.md
  const hasReleaseNotes = await fileExists("RELEASE_NOTES.md");
  if (hasReleaseNotes) {
    checks.push({ name: "RELEASE_NOTES.md", status: "pass", message: "Release notes exist" });
  } else {
    checks.push({
      name: "RELEASE_NOTES.md",
      status: "missing",
      message: "RELEASE_NOTES.md not found",
    });
    score -= 10;
  }

  // 5. Check for package.json (npm publish)
  const hasPackage = await fileExists("package.json");
  if (hasPackage) {
    const pkg = JSON.parse(await fs.readFile(path.join(targetRoot(), "package.json"), "utf8"));
    if (pkg.version) {
      checks.push({
        name: "Package Version",
        status: "pass",
        message: `package.json version: ${pkg.version}`,
      });
    } else {
      checks.push({
        name: "Package Version",
        status: "warn",
        message: "package.json has no version field",
      });
      score -= 5;
    }
  }

  // 6. Check for Dockerfile
  const hasDocker = await fileExists("Dockerfile");
  if (hasDocker) {
    checks.push({ name: "Dockerfile", status: "pass", message: "Dockerfile exists" });
  } else {
    checks.push({
      name: "Dockerfile",
      status: "missing",
      message: "No Dockerfile found",
    });
    score -= 5;
  }

  // 7. Check for CI/CD
  const hasCI = await fileExists(".github/workflows/ci.yml") || 
                await fileExists(".github/workflows/ci.yaml") ||
                await fileExists(".gitlab-ci.yml") ||
                await fileExists("Jenkinsfile");
  if (hasCI) {
    checks.push({ name: "CI/CD Pipeline", status: "pass", message: "CI/CD configuration found" });
  } else {
    checks.push({
      name: "CI/CD Pipeline",
      status: "missing",
      message: "No CI/CD configuration found",
    });
    score -= 10;
  }

  // 8. Check for README
  const hasReadme = await fileExists("README.md");
  if (hasReadme) {
    const content = await fs.readFile(path.join(targetRoot(), "README.md"), "utf8");
    if (content.length < 500) {
      checks.push({
        name: "README.md",
        status: "warn",
        message: "README is too short",
        details: `${content.length} bytes`,
      });
      score -= 5;
    } else {
      checks.push({ name: "README.md", status: "pass", message: "README is complete" });
    }
  } else {
    checks.push({
      name: "README.md",
      status: "fail",
      message: "README.md not found",
    });
    score -= 20;
  }

  // 9. Check for LICENSE
  const hasLicense = await fileExists("LICENSE") || await fileExists("LICENSE.md");
  if (hasLicense) {
    checks.push({ name: "LICENSE", status: "pass", message: "License file exists" });
  } else {
    checks.push({
      name: "LICENSE",
      status: "missing",
      message: "No LICENSE file found",
    });
    score -= 10;
  }

  const healthy = score >= 70;

  log.push({ ts: now(), level: healthy ? "done" : "warn", msg: `ship_doctor score: ${Math.max(0, score)}/100` });

  return {
    healthy,
    score: Math.max(0, score),
    checks,
    commitsSinceRelease,
    lastReleaseTag: latestTag,
    lastReleaseDate,
    daysSinceRelease,
    log,
  };
}
