import { NextResponse } from "next/server";
import { findProject } from "@/lib/ensure";
import { buildSnapshot } from "@/lib/snapshot";

export const dynamic = "force-dynamic";

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function generateBadge(
  label: string,
  value: string,
  color: string,
  bgColor: string,
): string {
  const safeLabel = xmlEscape(label);
  const safeValue = xmlEscape(value);
  const safeColor = xmlEscape(color);
  const safeBgColor = xmlEscape(bgColor);
  const labelWidth = label.length * 7 + 10;
  const valueWidth = value.length * 7 + 16;
  const totalWidth = labelWidth + valueWidth;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20">
  <linearGradient id="a" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${totalWidth}" height="20" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="20" fill="#555"/>
    <rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${safeColor}"/>
    <rect width="${totalWidth}" height="20" fill="url(#a)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">
    <text x="${labelWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${safeLabel}</text>
    <text x="${labelWidth / 2}" y="14">${safeLabel}</text>
    <text x="${labelWidth + valueWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${safeValue}</text>
    <text x="${labelWidth + valueWidth / 2}" y="14">${safeValue}</text>
  </g>
</svg>`;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const type = url.searchParams.get("type") || "readiness";

    // Badge is public: if no project is connected, it returns a neutral "Unknown" badge.
    // NOT ensureProject() — public request, not from the server's own source tree
    // it cannot seed a project.
    const project = await findProject();
    if (!project) {
      return new Response(generateBadge("FinishOps", "Unknown", "#959da5", "#555"), {
        status: 200,
        headers: { "content-type": "image/svg+xml", "cache-control": "no-store" },
      });
    }
    const snapshot = await buildSnapshot(project.id);

    let label = "FinishOps";
    let value = "Unknown";
    let color = "#959da5";
    const bgColor = "#555";

    switch (type) {
      case "readiness": {
        const score = snapshot.scores.overall;
        value = `${score}%`;
        if (score >= 90) {
          label = "Release Ready";
          color = "#3fb950";
        } else if (score >= 70) {
          label = "Almost Ready";
          color = "#d29922";
        } else {
          label = "In Progress";
          color = "#f85149";
        }
        break;
      }

      case "dod": {
        const done = snapshot.dod.filter((d) => d.done).length;
        const total = snapshot.dod.length;
        value = `${Math.round((done / total) * 100)}%`;
        if (done === total) {
          label = "Definition of Done";
          color = "#3fb950";
        } else {
          label = "DoD Progress";
          color = "#d29922";
        }
        break;
      }

      case "tasks": {
        const open = snapshot.tasks.filter((t) => t.status !== "done").length;
        const done = snapshot.tasks.filter((t) => t.status === "done").length;
        value = `${done}/${done + open}`;
        if (open === 0) {
          label = "Tasks Complete";
          color = "#3fb950";
        } else {
          label = "Tasks Remaining";
          color = "#d29922";
        }
        break;
      }

      case "shipped": {
        if (snapshot.project.shippedAt) {
          label = "Shipped";
          value = snapshot.releases[0]?.tag || "v1.0.0";
          color = "#3fb950";
        } else {
          label = "Status";
          value = "Not Shipped";
          color = "#f85149";
        }
        break;
      }

      default:
        value = "v1";
    }

    const svg = generateBadge(label, value, color, bgColor);

    return new NextResponse(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (error) {
    const svg = generateBadge("FinishOps", "Error", "#f85149", "#555");
    return new NextResponse(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "no-cache",
      },
    });
  }
}
