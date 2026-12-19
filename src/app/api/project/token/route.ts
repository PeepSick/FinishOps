import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { enterWorkspace } from "@/lib/workspace";
import { proGate } from "@/lib/license";
import {
  readGitCredentials,
  readGitCredentialsStrict,
  writeGitCredentials,
  isCredentialsLocked,
  CredentialsLockedError,
} from "@/lib/credentials";
import { consume, rateLimitedResponse } from "@/lib/rate-limit";

/** Per-user per-minute write budget for the token write endpoint. */
const TOKEN_WRITE_LIMIT = { limit: 20, windowMs: 60_000 };
// Platform tokens: letters/digits and common token punctuation;
// whitespace, control characters, colons or values over 4KB are rejected.
const TOKEN_RE = /^[A-Za-z0-9._~+/=-]{1,4096}$/;

function readTokenField(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new Error(`${field} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!TOKEN_RE.test(trimmed)) {
    throw new Error(`${field} has an invalid token format`);
  }
  return trimmed;
}

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Session required" }, { status: 401 });
  // Token file is per user (git-credentials.json.u<id>); context is set in the handler.
  enterWorkspace(session.id);
  const c = readGitCredentials();
  return NextResponse.json({ github: !!c.github, gitlab: !!c.gitlab, locked: isCredentialsLocked() });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Session required" }, { status: 401 });
  enterWorkspace(session.id);

  // Write endpoint is rate-limited: an authenticated user cannot trigger
  // hundreds of encryption/disk writes per second.
  const budget = consume(`token:${session.id}`, TOKEN_WRITE_LIMIT);
  if (!budget.allowed) {
    return rateLimitedResponse(
      budget.retryAfterSeconds,
      "Too many token update attempts. Please try again shortly.",
    );
  }

  // Tier gate (P0-1/P0-2): private repo token is a Pro feature (private repository access).
  // GET (status read) stays free — the form/display is not restricted, writing is.
  const gate = await proGate("Private Repo Access (private repository token)");
  if (gate) return gate;

  let body: { github?: unknown; gitlab?: unknown };
  try {
    const raw = (await req.json()) as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    body = raw as { github?: unknown; gitlab?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  let incomingGithub: string | undefined;
  let incomingGitlab: string | undefined;
  try {
    incomingGithub = readTokenField(body.github, "github");
    incomingGitlab = readTokenField(body.gitlab, "gitlab");
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Invalid token" },
      { status: 400 },
    );
  }

  // Strict read: this is a read-modify-write. If the existing file can't be
  // decrypted/verified with the current key, we must NOT proceed as if it
  // were empty — doing so would merge the new field onto a falsely-empty
  // object and permanently overwrite the other platform's still-encrypted
  // token. See src/lib/credentials.ts (CredentialsLockedError) for the fix.
  let existing: { github?: string; gitlab?: string };
  try {
    existing = readGitCredentialsStrict();
  } catch (e) {
    if (e instanceof CredentialsLockedError) {
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    throw e;
  }

  const next = {
    github: incomingGithub ?? existing.github,
    gitlab: incomingGitlab ?? existing.gitlab,
  };

  try {
    writeGitCredentials(next);
  } catch (e) {
    if (e instanceof CredentialsLockedError) {
      // Defense in depth: covers a race where the file went from OK/empty to
      // locked between the readGitCredentialsStrict() above and this write.
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not write credentials" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    github: !!next.github,
    gitlab: !!next.gitlab,
  });
}
