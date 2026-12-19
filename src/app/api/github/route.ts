import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import type { PlatformKind } from "@/lib/platform.server";
import {
  getStatus,
  commit,
  push,
  createIssue,
  listIssues,
  createRelease,
  listReleases,
  addTag,
  commitAndPush,
  detectPlatform,
  PLATFORMS,
} from "@/lib/platform.server";
import { isTargetConnected, targetRoot } from "@/lib/target";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";
import { isSharedServerGitTokenAllowed, redactSecrets } from "@/lib/git-safety";
import { proGate } from "@/lib/license";

export const dynamic = "force-dynamic";

type GitHubAction =
  | { action: "status"; platform?: PlatformKind }
  | { action: "commit"; message: string; files?: string[]; platform?: PlatformKind }
  | { action: "push"; remote?: string; branch?: string; platform?: PlatformKind }
  | { action: "commit-and-push"; message: string; files?: string[]; platform?: PlatformKind }
  | { action: "create-issue"; title: string; body?: string; labels?: string[]; platform?: PlatformKind }
  | { action: "list-issues"; state?: "open" | "closed" | "all"; platform?: PlatformKind }
  | { action: "create-release"; tag: string; name: string; body: string; platform?: PlatformKind }
  | { action: "list-releases"; platform?: PlatformKind }
  | { action: "add-tag"; tag: string; message?: string; platform?: PlatformKind }
  | { action: "detect-platform" }
  | { action: "list-platforms" };

export async function GET() {
  // Per-user workspace: state is resolved through the caller's own target.
  // Context is set inside the handler (see the note in audit/route.ts).
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;
  const status = await getStatus();
  const platform = await detectPlatform();
  return NextResponse.json({
    status,
    platform,
    platforms: PLATFORMS,
    connected: isTargetConnected(),
    root: isTargetConnected() ? targetRoot() : null,
  });
}

export async function POST(req: Request) {
  try {
    // Git operations run only in the project the user connected.
    // Without a connected target, the operation would fall back to the server's own source tree.
    const userId = await requireWorkspaceUserId();
    enterWorkspace(userId);
    // When the operator shares the server git token explicitly, only an
    // allowlisted Pro user may reach CLI calls that receive it.
    if (process.env.FINISHOPS_SHARE_GIT_TOKEN === "1") {
      const gate = await proGate("Server git token (FINISHOPS_SHARE_GIT_TOKEN)");
      if (gate) return gate;
      if (!isSharedServerGitTokenAllowed(userId)) {
        return NextResponse.json({ error: "Server git token is not shared with this user" }, { status: 403 });
      }
    }
    if (!isTargetConnected()) {
      return NextResponse.json(
        { error: "Connect a project first (Project Source). Git operations will not run without a connected project." },
        { status: 409 },
      );
    }

    const unavailable = guardTarget();
    if (unavailable) return unavailable;

    const body = (await req.json()) as GitHubAction;

    switch (body.action) {
      case "status": {
        const status = await getStatus();
        const platform = body.platform || await detectPlatform();
        return NextResponse.json({ status, platform });
      }

      case "commit": {
        const result = await commit(body.message, body.files);
        return NextResponse.json(result);
      }

      case "push": {
        const result = await push(body.remote, body.branch);
        return NextResponse.json(result);
      }

      case "commit-and-push": {
        const result = await commitAndPush(body.message, body.files);
        return NextResponse.json(result);
      }

      case "create-issue": {
        const result = await createIssue(body.title, body.body, body.labels, body.platform);
        return NextResponse.json(result);
      }

      case "list-issues": {
        const result = await listIssues(body.state, body.platform);
        return NextResponse.json(result);
      }

      case "create-release": {
        const result = await createRelease(body.tag, body.name, body.body, body.platform);
        return NextResponse.json(result);
      }

      case "list-releases": {
        const result = await listReleases(body.platform);
        return NextResponse.json(result);
      }

      case "add-tag": {
        const result = await addTag(body.tag, body.message);
        return NextResponse.json(result);
      }

      case "detect-platform": {
        const platform = await detectPlatform();
        return NextResponse.json({ platform });
      }

      case "list-platforms": {
        return NextResponse.json({ platforms: PLATFORMS });
      }

      default:
        return NextResponse.json(
          { error: "Unknown action" },
          { status: 400 },
        );
    }
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    console.error("[security] /api/github error:", redactSecrets(raw));
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
