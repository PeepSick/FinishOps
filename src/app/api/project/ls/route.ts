import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { getSessionUser } from "@/lib/auth";
import { allowedLocalRoots, isInside, listAllowedSubdirs, resolveAllowedLocalDir } from "@/lib/fs-safety";

/**
 * List subdirectories of a server path for the Project Source picker.
 *
 * Security (P0): this used to default to /var/www and list any absolute path on
 * the machine, which leaked the server's directory tree to any signed-in user.
 * It now only walks directories inside FINISHOPS_LOCAL_ROOTS (empty = disabled),
 * resolves symlinks first, and never returns a parent outside the allowlist.
 */
export async function GET(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Session required" }, { status: 401 });

  const roots = allowedLocalRoots();
  if (roots.length === 0) {
    return NextResponse.json(
      {
        error:
          "Server directory browsing is disabled. An administrator can enable it by defining FINISHOPS_LOCAL_ROOTS.",
        enabled: false,
      },
      { status: 403 },
    );
  }

  const url = new URL(req.url);
  const requested = url.searchParams.get("path") || roots[0];
  const p = resolveAllowedLocalDir(requested);
  if (!p) {
    return NextResponse.json({ error: "This directory is outside the allowed roots" }, { status: 403 });
  }

  try {
    if (!fs.statSync(p).isDirectory()) {
      return NextResponse.json({ error: "Not a directory" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Path not found" }, { status: 400 });
  }

  let entries: string[] = [];
  try {
    // Real subdirectories only; symlinks/junctions are not listed (their target
    // may be outside the root, and resolveAllowedLocalDir would reject it on click).
    entries = listAllowedSubdirs(p);
  } catch {
    return NextResponse.json({ error: "Could not read" }, { status: 403 });
  }

  const parent = path.dirname(p);
  return NextResponse.json({
    path: p,
    parent: parent !== p && roots.some((root) => isInside(parent, root)) ? parent : null,
    dirs: entries,
    enabled: true,
  });
}
