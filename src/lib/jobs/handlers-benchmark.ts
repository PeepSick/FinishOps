import { registerHandler } from "./handlers";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { JobLog } from "./types";
import { safeGitEnv } from "@/lib/git-safety";

const execFileAsync = promisify(execFile);

registerHandler("benchmark", {
  async run(jobId, input, log) {
    // Any script in user input is IGNORED: otherwise any session owner could run
    // a .ts file uploaded under .workspaces (or another file on the server via
    // path traversal) with npx tsx. Only the server's own fixed benchmark script runs.
    const script = "bench/run.ts";
    const cwd = process.cwd();
    const scriptPath = path.join(cwd, "bench", "run.ts");

    let st;
    try {
      st = await fs.lstat(scriptPath);
    } catch {
      throw new Error(`Benchmark script not found: ${script}`);
    }
    if (st.isSymbolicLink() || !st.isFile()) {
      throw new Error("Benchmark script must be a regular file");
    }

    await log({ ts: new Date().toISOString(), level: "info", msg: `Benchmark running: ${script}…` });

    const startTime = Date.now();

    let stdout: string;
    let stderr: string;

    try {
      const result = await execFileAsync("npx", ["tsx", script], {
        cwd,
        timeout: 120_000,
        maxBuffer: 10 * 1024 * 1024,
        // Server secrets (DB, SESSION_SECRET, token key) do not leak into the
        // benchmark process; only the basic runtime environment passes through.
        env: { ...safeGitEnv(), FORCE_COLOR: "0" },
      });
      stdout = result.stdout;
      stderr = result.stderr;
    } catch (err: unknown) {
      const execErr = err as { stdout?: string; stderr?: string; message?: string };
      stdout = execErr.stdout ?? "";
      stderr = execErr.stderr ?? execErr.message ?? String(err);
    }

    const elapsed = Date.now() - startTime;

    await log({ ts: new Date().toISOString(), level: "info", msg: `Benchmark took ${elapsed}ms` });

    if (stderr) {
      await log({ ts: new Date().toISOString(), level: "warn", msg: `stderr: ${stderr.slice(0, 500)}` });
    }

    // Parse healthcheckMs from output (bench/run.ts logs { healthcheckMs: ... })
    const metrics: Record<string, number> = {};
    const match = stdout.match(/healthcheckMs['":\s]+(\d+(?:\.\d+)?)/i);
    if (match) {
      metrics.healthcheckMs = parseFloat(match[1]);
    }

    // Try to read bench/report.md if it exists
    let reportExists = false;
    try {
      await fs.access(path.join(cwd, "bench/report.md"));
      reportExists = true;
    } catch {
      // no report
    }

    await log({ ts: new Date().toISOString(), level: "ok", msg: `Benchmark completed — ${JSON.stringify(metrics)}` });

    return {
      script,
      elapsed,
      metrics,
      reportExists,
      stdout: stdout.slice(0, 2000),
      stderr: stderr ? stderr.slice(0, 1000) : null,
    };
  },
});
