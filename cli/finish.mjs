#!/usr/bin/env node

import { execFile as cpExecFile } from "node:child_process";
import { promisify } from "node:util";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const execFile = promisify(cpExecFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/* ------------------------------------------------------------------ */
/* Colors                                                               */
/* ------------------------------------------------------------------ */

const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
};

const log = {
  info: (msg) => console.log(`${colors.cyan}ℹ${colors.reset} ${msg}`),
  success: (msg) => console.log(`${colors.green}✓${colors.reset} ${msg}`),
  warn: (msg) => console.log(`${colors.yellow}⚠${colors.reset} ${msg}`),
  error: (msg) => console.log(`${colors.red}✗${colors.reset} ${msg}`),
  cmd: (msg) => console.log(`${colors.dim}$ ${msg}${colors.reset}`),
  header: (msg) => console.log(`\n${colors.bold}${colors.magenta}${msg}${colors.reset}\n`),
  step: (n, msg) => console.log(`${colors.bold}${colors.cyan}${n}.${colors.reset} ${msg}`),
};

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

async function git(args) {
  try {
    const { stdout, stderr } = await execFile("git", args, { timeout: 30000 });
    return (stdout || stderr || "").trim();
  } catch {
    return "";
  }
}

async function fileExists(filePath) {
  try {
    await fs.access(path.join(process.cwd(), filePath));
    return true;
  } catch {
    return false;
  }
}

async function runCommand(cmd, args = []) {
  try {
    const { stdout, stderr } = await execFile(cmd, args, { timeout: 60000 });
    return { stdout: stdout.trim(), stderr: stderr.trim() };
  } catch (error) {
    return { stdout: "", stderr: error instanceof Error ? error.message : "Command failed" };
  }
}

/* ------------------------------------------------------------------ */
/* Commands                                                             */
/* ------------------------------------------------------------------ */

async function cmdAudit() {
  log.header("🔍 AUDIT REPOSITORY");

  log.step(1, "Scanning repository...");
  const files = await git(["ls-files"]);
  const fileCount = files.split("\n").filter(Boolean).length;
  log.success(`Found ${fileCount} tracked files`);

  const checks = [
    { name: "README.md", critical: true },
    { name: "CHANGELOG.md", critical: true },
    { name: "LICENSE", critical: true },
    { name: "SECURITY.md", critical: false },
    { name: "CONTRIBUTING.md", critical: false },
    { name: "Dockerfile", critical: false },
    { name: ".github/workflows/ci.yml", critical: false },
  ];

  log.step(2, "Checking required files...");
  let missing = 0;
  for (const check of checks) {
    const exists = await fileExists(check.name);
    if (exists) {
      log.success(check.name);
    } else {
      log.error(`${check.name} ${check.critical ? "(CRITICAL)" : ""}`);
      missing++;
    }
  }

  log.step(3, "Checking documentation...");
  const hasDocs = await fileExists("docs");
  if (hasDocs) {
    log.success("docs/ directory found");
  } else {
    log.warn("No docs/ directory");
  }

  log.step(4, "Checking tests...");
  const testFiles = (await git(["ls-files"])).split("\n").filter((f) => f.includes(".test.") || f.includes(".spec."));
  if (testFiles.length > 0) {
    log.success(`Found ${testFiles.length} test files`);
  } else {
    log.warn("No test files found");
  }

  log.header("📊 AUDIT SUMMARY");
  const total = checks.length;
  const passed = total - missing;
  const score = Math.round((passed / total) * 100);
  
  console.log(`${colors.bold}Score: ${score >= 80 ? colors.green : colors.yellow}${score}/100${colors.reset}`);
  console.log(`${colors.dim}Files: ${fileCount} tracked | ${passed}/${total} checks passed${colors.reset}\n`);
}

async function cmdDoctor() {
  log.header("🏥 SHIP DOCTOR");

  log.step(1, "Checking release tags...");
  const tags = await git(["tag", "--sort=-version:refname"]);
  const latestTag = tags.split("\n")[0] || null;

  if (latestTag) {
    log.success(`Latest tag: ${latestTag}`);

    const commitCount = await git(["rev-list", `${latestTag}..HEAD`, "--count"]);
    const commitsSince = parseInt(commitCount) || 0;
    
    if (commitsSince > 20) {
      log.error(`You have ${commitsSince} commits since the last release`);
    } else {
      log.success(`${commitsSince} commits since last release`);
    }
  } else {
    log.error("No release tags found");
  }

  log.step(2, "Checking CHANGELOG...");
  if (await fileExists("CHANGELOG.md")) {
    log.success("CHANGELOG.md exists");
  } else {
    log.error("CHANGELOG.md missing");
  }

  log.step(3, "Checking VERSION...");
  if (await fileExists("VERSION")) {
    const version = await fs.readFile(path.join(process.cwd(), "VERSION"), "utf8");
    log.success(`VERSION: ${version.trim()}`);
  } else {
    log.warn("VERSION file missing");
  }

  log.step(4, "Checking CI/CD...");
  const hasCI = await fileExists(".github/workflows/ci.yml") || 
                await fileExists(".gitlab-ci.yml");
  if (hasCI) {
    log.success("CI/CD configuration found");
  } else {
    log.warn("No CI/CD configuration");
  }

  log.header("📋 DOCTOR SUMMARY");
  console.log(`${colors.dim}Ship Doctor checks complete${colors.reset}\n`);
}

async function cmdShip() {
  log.header("🚀 SHIP PROJECT");

  log.step(1, "Running audit...");
  await cmdAudit();

  log.step(2, "Running ship doctor...");
  await cmdDoctor();

  log.step(3, "Checking Definition of Done...");
  const criticalFiles = ["README.md", "CHANGELOG.md", "LICENSE"];
  let allReady = true;
  
  for (const file of criticalFiles) {
    if (await fileExists(file)) {
      log.success(file);
    } else {
      log.error(`${file} missing`);
      allReady = false;
    }
  }

  if (!allReady) {
    log.error("Cannot ship: missing critical files");
    log.info("Run 'finish audit' to see what's missing");
    return;
  }

  log.header("✅ READY TO SHIP");
  console.log(`${colors.green}All checks passed!${colors.reset}`);
  console.log(`${colors.dim}Run 'finish release' to create a release${colors.reset}\n`);
}

async function cmdRelease() {
  log.header("📦 CREATE RELEASE");

  log.step(1, "Checking version...");
  let version = "v1.0.0";
  
  if (await fileExists("VERSION")) {
    version = `v${(await fs.readFile(path.join(process.cwd(), "VERSION"), "utf8")).trim()}`;
    log.success(`Version: ${version}`);
  } else {
    log.warn("No VERSION file, using v1.0.0");
  }

  log.step(2, "Creating git tag...");
  const existingTag = await git(["tag", "-l", version]);
  if (existingTag) {
    log.warn(`Tag ${version} already exists`);
  } else {
    await git(["tag", "-a", version, "-m", `Release ${version}`]);
    log.success(`Tag ${version} created`);
  }

  log.step(3, "Pushing tag...");
  const { stdout, stderr } = await runCommand("git", ["push", "origin", version]);
  if (stderr && !stderr.includes("new tag")) {
    log.error(`Push failed: ${stderr}`);
  } else {
    log.success(`Tag pushed to origin`);
  }

  log.step(4, "Checking GitHub CLI...");
  const { stdout: ghCheck } = await runCommand("gh", ["--version"]);
  if (ghCheck) {
    log.info("GitHub CLI detected. Creating GitHub release...");
    const { stdout, stderr } = await runCommand(
      "gh",
      ["release", "create", version, "--title", `Release ${version}`, "--generate-notes"]
    );
    if (stderr) {
      log.error(`GitHub release failed: ${stderr}`);
    } else {
      log.success(`GitHub release created`);
    }
  } else {
    log.warn("GitHub CLI not found, skipping GitHub release");
  }

  log.header("✅ RELEASE COMPLETE");
  console.log(`${colors.green}${version} released!${colors.reset}\n`);
}

async function cmdStatus() {
  log.header("📊 PROJECT STATUS");

  log.step(1, "Git status...");
  const branch = await git(["branch", "--show-current"]);
  log.success(`Branch: ${branch}`);

  const dirty = await git(["status", "--porcelain"]);
  if (dirty) {
    log.warn("Working directory is dirty");
  } else {
    log.success("Working directory clean");
  }

  log.step(2, "Commits ahead...");
  // git() already swallows errors and returns "" (e.g. no upstream configured),
  // so the old `|| echo 0` shell fallback is reproduced here without a shell.
  const aheadRaw = await git(["rev-list", "@{u}..HEAD", "--count"]);
  const ahead = aheadRaw || "0";
  log.info(`Commits ahead: ${ahead}`);

  log.step(3, "Latest tag...");
  const tags = await git(["tag", "--sort=-version:refname"]);
  const latestTag = tags.split("\n")[0];
  if (latestTag) {
    log.success(`Latest tag: ${latestTag}`);
  } else {
    log.warn("No tags found");
  }

  log.step(4, "File check...");
  const criticalFiles = ["README.md", "CHANGELOG.md", "LICENSE", "VERSION"];
  for (const file of criticalFiles) {
    if (await fileExists(file)) {
      log.success(file);
    } else {
      log.error(file);
    }
  }

  console.log("");
}

const VALID_REVIEWERS = ["claude", "codex", "gemini", "ollama", "openrouter", "openai-compatible"];

const SECURITY_DEMO_NOTICE =
  "DEMO/SIMULATION: This CLI command does not perform a real security audit, does not call the API, and does not produce results.";

async function cmdSecurityReview(args) {
  log.header("🛡️  FINISHOPS SECURITY REVIEW (DEMO)");
  log.warn(SECURITY_DEMO_NOTICE);

  const mode = args.includes("--deep") ? "deep" : args.includes("--quick") ? "quick" : "standard";
  const reviewers = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--reviewer" && args[i + 1]) {
      const name = args[i + 1];
      if (!VALID_REVIEWERS.includes(name)) {
        log.error(`Unknown reviewer: ${name}`);
        log.info(`Available: ${VALID_REVIEWERS.join(", ")}`);
        process.exit(1);
      }
      reviewers.push(name);
      i++;
    }
  }
  if (reviewers.length === 0) reviewers.push("claude", "codex");

  log.info(`Selected mode: ${mode.toUpperCase()}`);
  log.info(`Selected reviewers: ${reviewers.join(", ")}`);
  log.info("No files were scanned and no model was called.");
  log.info("For a real review, use Security Review in the dashboard or the authenticated POST /api/security/review endpoint.");
  console.log("");
}

async function cmdSecurityReport() {
  log.header("🛡️  FINISHOPS SECURITY REPORT (DEMO)");
  log.warn(SECURITY_DEMO_NOTICE);
  log.info("The real security report is available in the dashboard or via the authenticated GET /api/security/findings endpoint.");
  console.log("");
}

async function cmdSecurityFindings(args) {
  log.header("🛡️  SECURITY FINDINGS (DEMO)");
  log.warn(SECURITY_DEMO_NOTICE);

  const statusFilter = args.find((a) => a.startsWith("--status="));
  const filter = statusFilter ? statusFilter.split("=")[1] : "all";
  log.info(`Requested filter: ${filter}`);
  log.info("The findings list was not fetched. Real findings are available in the dashboard or via the authenticated GET /api/security/findings endpoint.");
  console.log("");
}

async function cmdSecurityVerify(args) {
  log.header("🛡️  VERIFY FINDING (DEMO)");
  log.warn(SECURITY_DEMO_NOTICE);

  const findingId = args[1];
  if (!findingId) {
    log.error("Usage: finish security verify <finding-id>");
    return;
  }

  log.info(`Requested finding: ${findingId}`);
  log.info("The verification request was not sent. Real verification is done in the dashboard or via the authenticated POST /api/security/verify endpoint.");
  console.log("");
}

async function cmdSecurityStatus() {
  log.header("🛡️  SECURITY STATUS");

  log.step(1, "Checking reviewers...");

  const cliReviewers = [
    { name: "claude", category: "CLI" },
    { name: "codex", category: "CLI" },
    { name: "gemini", category: "CLI" },
  ];
  for (const r of cliReviewers) {
    try {
      const { stdout } = await execFile(r.name, ["--version"], { timeout: 5000 });
      if (stdout.trim()) {
        log.success(`${r.name} — ${r.category} — available`);
      } else {
        log.warn(`${r.name} — ${r.category} — unavailable`);
      }
    } catch {
      log.warn(`${r.name} — ${r.category} — unavailable`);
    }
  }

  const httpReviewers = [
    { name: "ollama", category: "Local", check: "OLLAMA_MODEL" },
    { name: "openrouter", category: "API", check: "OPENROUTER_API_KEY" },
    { name: "openai-compatible", category: "API", check: "FINISHOPS_AI_BASE_URL" },
  ];
  for (const r of httpReviewers) {
    const configured = !!process.env[r.check];
    if (configured) {
      log.success(`${r.name} — ${r.category} — configured`);
    } else {
      log.warn(`${r.name} — ${r.category} — not configured`);
    }
  }

  log.step(2, "Security readiness...");
  console.log(`${colors.dim}Open dashboard for detailed security status: http://localhost:3000${colors.reset}\n`);
}

async function cmdHelp() {
  console.log(`
${colors.bold}${colors.magenta}FinishOps CLI${colors.reset} - Autonomous Release Engineer

${colors.bold}Usage:${colors.reset}
  finish <command>

${colors.bold}Commands:${colors.reset}
  ${colors.cyan}audit${colors.reset}               Scan repository and check completeness
  ${colors.cyan}doctor${colors.reset}              Run Ship Doctor health check
  ${colors.cyan}ship${colors.reset}                Pre-ship validation
  ${colors.cyan}release${colors.reset}             Create release tag and GitHub release
  ${colors.cyan}status${colors.reset}              Show project status
  ${colors.cyan}security review${colors.reset}     Run multi-model AI security review
  ${colors.cyan}security report${colors.reset}     Generate security report
  ${colors.cyan}security findings${colors.reset}   List security findings
  ${colors.cyan}security verify${colors.reset}     Verify a specific finding
  ${colors.cyan}security status${colors.reset}     Show security reviewer status
  ${colors.cyan}help${colors.reset}                Show this help

${colors.bold}Examples:${colors.reset}
  finish audit                    # Check what's missing
  finish doctor                   # Health check
  finish ship                     # Ready to ship?
  finish release                  # Create release
  finish security review          # Run security review (standard)
  finish security review --deep   # Deep security review
  finish security review --reviewer ollama  # Use Ollama
  finish security review --reviewer claude --reviewer ollama  # Multiple
  finish security verify SEC-042  # Verify a finding

${colors.dim}Note: the security review/report/findings/verify commands are DEMO-only; real results come from the dashboard/API.${colors.reset}
${colors.dim}For more info, visit: https://github.com/your-username/finishops${colors.reset}
`);
}

/* ------------------------------------------------------------------ */
/* Main                                                                 */
/* ------------------------------------------------------------------ */

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || "help";

  switch (command) {
    case "audit":
      await cmdAudit();
      break;
    case "doctor":
      await cmdDoctor();
      break;
    case "ship":
      await cmdShip();
      break;
    case "release":
      await cmdRelease();
      break;
    case "status":
      await cmdStatus();
      break;
    case "security": {
      const subCommand = args[1] || "status";
      const subArgs = args.slice(2);
      switch (subCommand) {
        case "review":
          await cmdSecurityReview(subArgs);
          break;
        case "report":
          await cmdSecurityReport();
          break;
        case "findings":
          await cmdSecurityFindings(subArgs);
          break;
        case "verify":
          await cmdSecurityVerify(args);
          break;
        case "status":
          await cmdSecurityStatus();
          break;
        default:
          log.error(`Unknown security subcommand: ${subCommand}`);
          log.info("Available: review, report, findings, verify, status");
      }
      break;
    }
    case "help":
    case "--help":
    case "-h":
      await cmdHelp();
      break;
    default:
      log.error(`Unknown command: ${command}`);
      await cmdHelp();
  }
}

main().catch((error) => {
  log.error(error.message);
  process.exit(1);
});
