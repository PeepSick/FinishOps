import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { getSessionUser } from "@/lib/auth";
import { setTargetRoot } from "@/lib/target";
import { resetAll } from "@/lib/ensure";
import { invalidateStateCache } from "@/app/api/state/route";
import { isInside, safeName, safeUploadDestination } from "@/lib/fs-safety";
import { workspaceDirFor, enterWorkspace } from "@/lib/workspace";
import { stripUploadTopFolder } from "@/lib/upload-path";

/**
 * Upload a folder from the user's own machine (via a webkitdirectory picker)
 * and scan it. The client sends each file with its relative path as the FormData
 * field name. Files are written under .workspaces/<topFolder>/ and the workspace
 * is re-seeded so the dashboard reflects the uploaded project — no server-side
 * filesystem access required.
 *
 * Security (P0): the folder name used to come straight from the browser and was
 * joined into `.workspaces/<name>` before an rm -rf. A name like ".." therefore
 * deleted the application directory. Names are now restricted to one safe
 * segment, every destination is proven to stay inside that workspace, and the
 * upload has file-count/size caps.
 */

const MAX_FILES = 5_000;
const MAX_TOTAL_BYTES = 250 * 1024 * 1024; // 250 MB
// small allowance for multipart boundaries/headers; actual file total is counted separately.
const MAX_BODY_BYTES = MAX_TOTAL_BYTES + 1024 * 1024;

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Session required" }, { status: 401 });
  // setTargetRoot/resetAll must use the session owner's target.
  enterWorkspace(session.id);

  // req.formData() buffers the whole body; reject requests over the limit
  // before parsing (normal browser uploads send Content-Length).
  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Upload size exceeds the 250 MB limit" }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "File could not be uploaded" }, { status: 400 });
  }

  let rawName = "uploaded-project";
  const entries: { rel: string; file: File }[] = [];
  let totalBytes = 0;

  for (const [key, value] of form.entries()) {
    if (!(value instanceof File) || value.size === 0) continue;
    const rel = key;
    if (rel.includes("/") || rel.includes("\\")) {
      rawName = rel.split(/[\\/]/)[0] || rawName;
    }
    totalBytes += value.size;
    entries.push({ rel, file: value });
  }

  if (entries.length === 0) {
    return NextResponse.json({ error: "No files were selected" }, { status: 400 });
  }
  if (entries.length > MAX_FILES) {
    return NextResponse.json(
      { error: `At most ${MAX_FILES} files can be uploaded` },
      { status: 413 },
    );
  }
  if (totalBytes > MAX_TOTAL_BYTES) {
    return NextResponse.json({ error: "Upload size exceeds the 250 MB limit" }, { status: 413 });
  }

  const projectName = safeName(rawName, "uploaded-project");
  // The top folder added by webkitdirectory is dropped from the path only if it
  // has a safe name and matches the base name (stripUploadTopFolder).
  const stripTop = safeName(rawName, "") === rawName ? rawName : null;
  // Separate workspace root per user: uploads do not overwrite each other.
  const workspacesDir = workspaceDirFor(session.id);
  const base = path.join(workspacesDir, projectName);

  // base is always exactly one level below .workspaces: never ".workspaces" itself.
  if (path.dirname(base) !== workspacesDir) {
    return NextResponse.json({ error: "Invalid project name" }, { status: 400 });
  }

  // Validate all paths before touching disk: if there is a single "../", symlink or
  // .git path, reject the whole request (do not silently skip and write partially).
  const validated: { dest: string; file: File }[] = [];
  for (const { rel, file } of entries) {
    // The browser (webkitdirectory) sends each file as "<selected-folder>/<inner-path>".
    // The top folder name is already used as the workspace directory (base), and
    // it is dropped from the path so files are not nested under base/<top>/...;
    // otherwise the scan root would appear empty.
    const dest = safeUploadDestination(base, stripUploadTopFolder(rel, stripTop));
    if (!dest) {
      return NextResponse.json(
        { error: "Invalid file path (../, absolute path, .git or symlink rejected)" },
        { status: 400 },
      );
    }
    validated.push({ dest, file });
  }

  fs.mkdirSync(workspacesDir, { recursive: true });
  // If base is a symlink/junction, recursive rm must not delete the target; remove only the link.
  try {
    const st = fs.lstatSync(base);
    if (st.isSymbolicLink()) {
      fs.unlinkSync(base);
    } else {
      fs.rmSync(base, { recursive: true, force: true });
    }
  } catch {
    /* base does not exist yet */
  }
  fs.mkdirSync(base, { recursive: true });
  const realBase = fs.realpathSync(base);

  let written = 0;
  for (const { dest, file } of validated) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    // Verify the real parent is still inside base after mkdir
    // (final check against a concurrent symlink swap).
    const realParent = fs.realpathSync(path.dirname(dest));
    if (!isInside(realParent, realBase)) continue;
    const buf = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(dest, buf);
    written++;
  }

  if (written === 0) {
    return NextResponse.json({ error: "Could not write a valid file" }, { status: 400 });
  }

  const applied = setTargetRoot(base);
  await resetAll();
  // Same user-visible cache contract as POST /api/project: the dashboard must
  // not serve the pre-upload empty snapshot for the next 30 seconds.
  invalidateStateCache(session.id);
  return NextResponse.json({ ok: true, root: applied, files: written });
}

