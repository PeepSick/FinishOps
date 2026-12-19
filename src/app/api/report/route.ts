import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureProject, findProject } from "@/lib/ensure";
import { renderReportHtml } from "@/lib/report";
import { buildSnapshot } from "@/lib/snapshot";
import { isTargetConnected } from "@/lib/target";
import { enterWorkspace } from "@/lib/workspace";
import pkg from "../../../../package.json";

export const dynamic = "force-dynamic";

const REPORT_FILENAME = "finishops-report.html";

export async function GET(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Session required" }, { status: 401 });
  }
  // Re-establish context inside the handler: enterWorkspace in getSessionUser does
  // not carry over after headers() await (see api/state).
  // Without it, isTargetConnected() reads legacy target.json and the report is empty.
  enterWorkspace(session.id);
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;

  const url = new URL(req.url);
  const autoPrint = url.searchParams.get("format") === "pdf";
  const download = url.searchParams.get("download") === "1";

  // Read endpoint: if no project exists yet and no target is connected, buildSnapshot(0)
  // returns the existing empty connected:false snapshot. If a target is connected but
  // the project row does not exist yet, complete it with ensureProject() like other routes.
  let project = await findProject();
  if (!project && isTargetConnected()) {
    project = await ensureProject();
  }
  const snapshot = await buildSnapshot(project?.id ?? 0);

  const version =
    typeof (pkg as { version?: unknown }).version === "string" &&
    (pkg as { version?: string }).version
      ? (pkg as { version: string }).version
      : "0.1.0";

  const html = renderReportHtml(
    snapshot,
    { generatedAt: new Date().toISOString(), version },
    autoPrint,
  );

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${REPORT_FILENAME}"`,
      "Cache-Control": "no-store",
    },
  });
}
