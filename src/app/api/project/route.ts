import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { getSessionUser } from "@/lib/auth";
import { targetRoot, setTargetRoot, isTargetConnected } from "@/lib/target";
import { resetAll } from "@/lib/ensure";
import { invalidateStateCache } from "@/app/api/state/route";
import { readGitCredentials } from "@/lib/credentials";
import { isInside, resolveAllowedLocalDir, safeName, shortHash } from "@/lib/fs-safety";
import { workspaceDirFor, enterWorkspace } from "@/lib/workspace";
import { userHasTier } from "@/lib/license";
import {
  GIT_SAFETY_ARGS,
  buildGitEnv,
  classifyRepoSource,
  isSharedServerGitTokenAllowed,
  redactSecrets,
} from "@/lib/git-safety";

const GIT_TIMEOUT_MS = 120_000;
const MAX_STDERR_BYTES = 64 * 1024;

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Session required" }, { status: 401 });
  // enterWorkspace inside getSessionUser() does not carry over to this handler;
  // set the context explicitly inside the handler (otherwise the target file becomes orphaned/legacy).
  enterWorkspace(session.id);
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;
  const connected = isTargetConnected();
  return NextResponse.json({ root: connected ? targetRoot() : null, connected });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Session required" }, { status: 401 });
  // Per-user target file (data/targets/<id>.json). Context must be set inside
  // the handler: enterWorkspace in auth.ts is lost after return.
  enterWorkspace(session.id);

  let body: { source?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const source = (body.source ?? "").trim();
  if (!source) {
    return NextResponse.json({ error: "Repository URL or absolute path required" }, { status: 400 });
  }
  // Repository address validation: leading "-", file://, ext::, ssh://, http://,
  // URL userinfo (token) and control characters are rejected.
  let parsed: ReturnType<typeof classifyRepoSource>;
  try {
    parsed = classifyRepoSource(source);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Invalid repository address" },
      { status: 400 },
    );
  }

  let root: string;

  if (parsed.kind === "git") {
    const gitSource = parsed.url;
    const name = repoDirName(gitSource);
    const workspaceRoot = workspaceDirFor(session.id);
    // Separate clone directory per user: the same repository name does not collide between two users.
    const dir = path.join(workspaceRoot, name);
    if (path.dirname(dir) !== workspaceRoot) {
      return NextResponse.json({ error: "Invalid repository name" }, { status: 400 });
    }
    // Server env token fallback is off by default; only an explicitly listed
    // Pro user can use it when FINISHOPS_SHARE_GIT_TOKEN=1 is set.
    const allowServerEnvToken =
      isSharedServerGitTokenAllowed(session.id) && (await userHasTier("pro"));
    const env = buildGitEnv(gitSource, process.env, { allowServerEnvToken });

    try {
      if (fs.existsSync(dir)) {
        const st = fs.lstatSync(dir);
        if (st.isSymbolicLink() || !st.isDirectory()) {
          return NextResponse.json({ error: "Workspace directory is not safe" }, { status: 409 });
        }
        const realRoot = fs.realpathSync(workspaceRoot);
        const realDir = fs.realpathSync(dir);
        if (!isInside(realDir, realRoot)) {
          return NextResponse.json({ error: "Workspace directory is not safe" }, { status: 409 });
        }
        // Never store a token in .git/config: the remote stays the clean URL and
        // the credential travels in an environment-supplied header.
        await run("git", [...GIT_SAFETY_ARGS, "-C", dir, "remote", "set-url", "origin", gitSource], env);
        await run("git", [...GIT_SAFETY_ARGS, "-C", dir, "pull", "--ff-only"], env);
      } else {
        fs.mkdirSync(path.dirname(dir), { recursive: true });
        await run(
          "git",
          [...GIT_SAFETY_ARGS, "clone", "--depth", "1", "--no-tags", "--", gitSource, dir],
          env,
        );
        await run("git", [...GIT_SAFETY_ARGS, "-C", dir, "remote", "set-url", "origin", gitSource], env);
      }
      root = dir;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "clone/pull failed";
      const safeMsg = scrubErrorPaths(redactSecrets(msg, knownSecrets()), session.id).slice(0, 240);
      return NextResponse.json({ error: `Could not fetch repository: ${safeMsg}` }, { status: 502 });
    }
  } else {
    // Local directory selection is opt-in through FINISHOPS_LOCAL_ROOTS.
    // Without an allowlist this endpoint would read and later write anywhere the
    // server process can reach, which is a remote filesystem primitive.
    const allowed = resolveAllowedLocalDir(parsed.path);
    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "Local directory selection is disabled on this server. Use a repository URL, or define allowed roots with FINISHOPS_LOCAL_ROOTS as an administrator.",
        },
        { status: 403 },
      );
    }
    if (!fs.statSync(allowed).isDirectory()) {
      return NextResponse.json(
        { error: "Path not found or not a directory" },
        { status: 400 },
      );
    }
    root = allowed;
  }

  const applied = setTargetRoot(root);
  // Re-seed the workspace against the newly connected target so the dashboard
  // reflects the user's project instead of FinishOps' own source tree.
  await resetAll();
  // Drop any cached dashboard snapshot for this user immediately; otherwise
  // the 30s cache keeps serving the previous project (or an empty state).
  invalidateStateCache(session.id);
  return NextResponse.json({ ok: true, root: applied });
}

/** Safe directory name for a cloned repository. */
function repoDirName(source: string): string {
  const last = source
    .replace(/\.git$/i, "")
    .split(/[/:]/)
    .filter(Boolean)
    .pop();
  return safeName(last, `repo-${shortHash(source)}`);
}

/** Known token values: used for error/log redaction. */
function knownSecrets(): string[] {
  const creds = readGitCredentials();
  return [creds.github, creds.gitlab, process.env.GITHUB_TOKEN, process.env.GITLAB_TOKEN].filter(
    (v): v is string => typeof v === "string" && v.length > 0,
  );
}

/** Strips server/workspace absolute paths from an error message. */
function scrubErrorPaths(message: string, userId: number | null): string {
  let out = message;
  const roots = [process.cwd(), workspaceDirFor(userId)];
  for (const root of roots) {
    if (root) out = out.split(root).join("[workspace]");
  }
  return out;
}

/**
 * Runs a git command: NO shell, environment comes from an allowlist, duration and
 * stderr size are bounded. The token never enters argv (env-based extraheader).
 */
function run(cmd: string, args: string[], env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, {
      windowsHide: true,
      env,
      shell: false,
      stdio: ["ignore", "ignore", "pipe"],
    });
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        p.kill();
      } catch {
        /* the process may already have exited */
      }
      reject(new Error("operation timed out"));
    }, GIT_TIMEOUT_MS);

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    p.stderr.on("data", (d: Buffer) => {
      if (stderr.length < MAX_STDERR_BYTES) {
        stderr += d.toString().slice(0, MAX_STDERR_BYTES - stderr.length);
      }
    });
    p.on("error", (err) => finish(() => reject(err)));
    p.on("close", (code) => {
      finish(() => {
        if (code === 0) resolve();
        else reject(new Error(stderr.trim().slice(0, 300) || `exit ${code}`));
      });
    });
  });
}
