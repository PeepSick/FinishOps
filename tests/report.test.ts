import { describe, expect, it } from "vitest";
import { escapeHtml, renderReportHtml, type ReportMeta } from "../src/lib/report";
import type { SecurityFinding } from "../src/lib/security/types";
import type { Snapshot } from "../src/lib/types";

const META: ReportMeta = {
  generatedAt: "2026-12-15T10:00:00.000Z",
  version: "0.1.0",
};

function finding(overrides: Partial<SecurityFinding> = {}): SecurityFinding {
  return {
    id: "f-1",
    title: "SQL enjeksiyonu",
    category: "input_security",
    severity: "high",
    status: "confirmed",
    confidence: 0.9,
    location: { file: "src/db/query.ts", lineStart: 42 },
    description: "User input is concatenated directly into the query.",
    impact: "Data leak",
    reportedBy: ["reviewer-a"],
    verifiedBy: ["reviewer-b"],
    relatedFindings: [],
    createdAt: "2026-12-15T09:00:00.000Z",
    ...overrides,
  };
}

function snapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    connected: true,
    scan: {
      root: "/repo/finishops",
      fileCount: 128,
      files: [],
    },
    project: {
      id: 1,
      name: "FinishOps",
      repo: "local/finishops",
      tagline: "Release engineer",
      openDebt: 7,
      auditedAt: "2026-12-15T09:30:00.000Z",
      shippedAt: null,
    },
    items: [
      {
        id: 1,
        key: "readme",
        label: "README",
        category: "documentation",
        status: "partial",
        completeness: 60,
        detail: "Installation section is missing",
      },
    ],
    tasks: [
      {
        id: 11,
        title: "Complete README.md",
        priority: "critical",
        category: "documentation",
        auditKey: "readme",
        targets: "readme",
        debt: 3,
        status: "queued",
        order: 0,
        doneAt: null,
      },
    ],
    scores: {
      categories: {
        architecture: 90,
        tests: 70,
        documentation: 60,
        security: 40,
        release: 20,
        unwired: 10,
      },
      overall: 55,
    },
    dod: [
      { key: "readme", label: "README complete", done: false, note: "Installation missing" },
      { key: "tests", label: "Tests passed", done: true, note: "Green" },
    ],
    ready: false,
    debt: { records: [], open: 7 },
    releases: [
      {
        id: 2,
        version: "v0.1.0",
        tag: "v0.1.0",
        headline: "Initial release",
        notes: "Initial release notes",
        changelog: "",
        createdAt: "2026-12-14T12:00:00.000Z",
      },
    ],
    denials: [],
    security: {
      reviews: [],
      latestReview: null,
      findings: [],
      unresolvedFindings: [finding()],
      readiness: {
        score: 60,
        breakdown: {
          unresolvedCritical: 0,
          unresolvedHigh: 0,
          confirmedVulns: 0,
          staticAnalysis: 0,
          dependencyVulns: 0,
          exposedSecrets: 0,
          reviewerCoverage: 0,
          verificationCoverage: 0,
        },
        blocked: false,
        blockReasons: [],
      },
      reviewers: [],
    },
    ...overrides,
  };
}

describe("escapeHtml", () => {
  it("escapes all HTML-sensitive characters", () => {
    expect(escapeHtml(`<script>alert("x&'y")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&amp;&#39;y&quot;)&lt;/script&gt;",
    );
  });
});

describe("renderReportHtml", () => {
  it("renders document title, project identity and metadata", () => {
    const html = renderReportHtml(snapshot(), META);
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<title>FinishOps Report — FinishOps</title>");
    expect(html).toContain("FinishOps Report");
    expect(html).toContain("local/finishops");
    expect(html).toContain("/repo/finishops");
    expect(html).toContain("Engine version: 0.1.0");
    expect(html).toContain("128 files scanned");
  });

  it("escapes project-controlled strings to prevent XSS", () => {
    const evil = `<img src=x onerror="alert('xss')">`;
    const html = renderReportHtml(
      snapshot({
        project: {
          ...snapshot().project,
          name: evil,
          repo: `<script>bad()</script>`,
        },
        scan: { ...snapshot().scan, root: `<b>root</b>` },
      }),
      { ...META, version: `<i>v1</i>` },
    );

    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>bad()</script>");
    expect(html).not.toContain("<b>root</b>");
    expect(html).not.toContain("<i>v1</i>");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;");
    expect(html).toContain("&lt;script&gt;bad()&lt;/script&gt;");
    expect(html).toContain("&lt;b&gt;root&lt;/b&gt;");
    expect(html).toContain("Engine version: &lt;i&gt;v1&lt;/i&gt;");
  });

  it("renders overall score, band and category bars", () => {
    const html = renderReportHtml(snapshot(), META);
    expect(html).toContain('<div class="num" style="color:#92400e">55</div>');
    expect(html).toContain("Partial");
    expect(html).toContain("width:90%;background:#0f766e");
    expect(html).toContain("width:70%;background:#2563eb");
    expect(html).toContain("Architecture");
    expect(html).toContain("Tests");
    expect(html).toContain("Unwired Code");
    expect(html).toContain("weight 20%");
  });

  it("renders DoD rows with done markers and escaped notes", () => {
    const html = renderReportHtml(
      snapshot({
        dod: [
          { key: "a", label: "Read <item>", done: true, note: "Note & detail" },
          { key: "b", label: "Missing item", done: false, note: "Pending" },
        ],
      }),
      META,
    );
    expect(html).toContain("Read &lt;item&gt;");
    expect(html).toContain("Note &amp; detail");
    expect(html).toContain("✔");
    expect(html).toContain("✘");
    expect(html).toContain("1/2");
    expect(html).toContain("Missing item");
  });

  it("renders audit items with scores and details", () => {
    const html = renderReportHtml(snapshot(), META);
    expect(html).toContain("Audit Items (1)");
    expect(html).toContain("readme");
    expect(html).toContain("Installation section is missing");
    expect(html).toContain(">60</span>");
  });

  it("renders security findings and escapes their fields", () => {
    const html = renderReportHtml(
      snapshot({
        security: {
          ...snapshot().security!,
          unresolvedFindings: [
            finding({
              title: `<script>find()</script>`,
              description: `Description <b>bold</b>`,
              location: { file: `src/<x>.ts`, lineStart: 42 },
            }),
          ],
        },
      }),
      META,
    );
    expect(html).toContain("Security Findings (1)");
    expect(html).toContain("&lt;script&gt;find()&lt;/script&gt;");
    expect(html).toContain("src/&lt;x&gt;.ts:42");
    expect(html).toContain("Description &lt;b&gt;bold&lt;/b&gt;");
    expect(html).not.toContain("<script>find()</script>");
  });

  it("shows an empty message when there are no unresolved findings", () => {
    const html = renderReportHtml(
      snapshot({
        security: {
          ...snapshot().security!,
          unresolvedFindings: [],
        },
      }),
      META,
    );
    expect(html).toContain("No open security findings.");
  });

  it("renders tasks and releases", () => {
    const html = renderReportHtml(
      snapshot({
        tasks: [
          {
            id: 1,
            title: "Finish <task>",
            priority: "high",
            category: "tests",
            auditKey: "tests",
            targets: "tests",
            debt: 5,
            status: "done",
            order: 0,
            doneAt: "2026-12-15T09:00:00.000Z",
          },
        ],
        releases: [
          {
            id: 1,
            version: "v1.0.0",
            tag: "v1.0.0",
            headline: null,
            notes: "Not <script>x</script>",
            changelog: "",
            createdAt: "2026-12-14T12:00:00.000Z",
          },
        ],
      }),
      META,
    );
    expect(html).toContain("Tasks (1)");
    expect(html).toContain("Finish &lt;task&gt;");
    expect(html).toContain("high");
    expect(html).toContain("✔ done");
    expect(html).toContain("Releases");
    expect(html).toContain("v1.0.0");
    expect(html).toContain("Not &lt;script&gt;x&lt;/script&gt;");
    expect(html).not.toContain("<script>x</script>");
  });

  it("includes the print call and button only when autoPrint is true", () => {
    const auto = renderReportHtml(snapshot(), META, true);
    expect(auto).toContain("window.print();");
    expect(auto).toContain("<script>");
    expect(auto).toContain("Save as PDF");

    const manual = renderReportHtml(snapshot(), META, false);
    expect(manual).not.toContain("window.print");
    expect(manual).not.toContain("<script>");
    expect(manual).not.toContain('<button class="print-btn"');
  });

  it("handles a disconnected empty snapshot without crashing", () => {
    const empty: Snapshot = {
      connected: false,
      scan: { root: "", fileCount: 0, files: [] },
      project: {
        id: 0,
        name: "",
        repo: "",
        tagline: null,
        openDebt: 0,
        auditedAt: null,
        shippedAt: null,
      },
      items: [],
      tasks: [],
      scores: {
        categories: {
          architecture: 0,
          tests: 0,
          documentation: 0,
          security: 0,
          release: 0,
          unwired: 0,
        },
        overall: 0,
      },
      dod: [],
      ready: false,
      debt: { records: [], open: 0 },
      releases: [],
      denials: [],
    };
    const html = renderReportHtml(empty, META);
    expect(html).toContain("FinishOps Report");
    expect(html).toContain("Project");
    expect(html).toContain("0 files scanned");
  });
});
