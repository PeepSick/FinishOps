import type {
  ReviewCategory,
  ReviewMode,
  ReviewerCategory,
  ReviewerProvenance,
  SecurityFinding,
  SecurityReviewResult,
} from "../security/types";

export interface SecurityReviewer {
  name: string;
  label: string;
  category: ReviewerCategory;
  cliCommand?: string;

  isAvailable(): Promise<boolean>;

  review(request: {
    mode: ReviewMode;
    category: ReviewCategory;
    files: { path: string; content: string }[];
    prompt: string;
  }): Promise<SecurityReviewResult>;
}

export abstract class BaseReviewer implements SecurityReviewer {
  abstract name: string;
  abstract label: string;
  abstract category: ReviewerCategory;
  cliCommand?: string;

  abstract isAvailable(): Promise<boolean>;

  abstract review(request: {
    mode: ReviewMode;
    category: ReviewCategory;
    files: { path: string; content: string }[];
    prompt: string;
  }): Promise<SecurityReviewResult>;

  protected parseProvenance(raw: string, adapter: string): ReviewerProvenance {
    const provenance: ReviewerProvenance = { adapter };
    try {
      const parsed = JSON.parse(raw);
      if (parsed.sessionId) provenance.sessionId = parsed.sessionId;
      if (parsed.modelUsage && typeof parsed.modelUsage === "object") {
        const entries = Object.entries(parsed.modelUsage) as [
          string,
          { inputTokens?: number; canonicalModel?: string; provider?: string },
        ][];
        if (entries.length > 0) {
          const dominant = entries.reduce((best, [name, usage]) =>
            (usage.inputTokens ?? 0) > (best[1].inputTokens ?? 0) ? [name, usage] : best,
          entries[0]);
          provenance.model = dominant[1].canonicalModel || dominant[0];
          provenance.modelProvider = dominant[1].provider;
        }
        provenance.raw = parsed.modelUsage;
      }
    } catch {
      // non-JSON or unparseable — return adapter-only provenance
    }
    return provenance;
  }

  protected parseFindings(raw: string, reviewerName: string): SecurityFinding[] {
    try {
      let jsonStr = raw;
      const fenceMatch = raw.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
      if (fenceMatch) {
        jsonStr = fenceMatch[1];
      }
      const parsed = JSON.parse(jsonStr.trim());
      if (Array.isArray(parsed)) {
        return parsed.map((f, i) => this.normalizeFinding(f, i, reviewerName));
      }
      if (parsed.findings && Array.isArray(parsed.findings)) {
        return parsed.findings.map((f: Record<string, unknown>, i: number) =>
          this.normalizeFinding(f, i, reviewerName),
        );
      }
      return [];
    } catch {
      return this.parseTextFindings(raw, reviewerName);
    }
  }

  private normalizeFinding(
    raw: Record<string, unknown>,
    index: number,
    reviewerName: string,
  ): SecurityFinding {
    return {
      id: `${reviewerName}-${Date.now()}-${index}`,
      title: String(raw.title || raw.issue || raw.vulnerability || "Unknown finding"),
      category: String(raw.category || raw.type || "unknown"),
      severity: this.normalizeSeverity(raw.severity || raw.risk || raw.level),
      status: "new",
      confidence: Number(raw.confidence || raw.score || 50),
      location: {
        file: String(raw.file || raw.path || raw.location || "unknown"),
        lineStart: raw.lineStart ? Number(raw.lineStart) : undefined,
        lineEnd: raw.lineEnd ? Number(raw.lineEnd) : undefined,
      },
      description: String(raw.description || raw.detail || raw.message || ""),
      impact: String(raw.impact || raw.risk || "Potential security issue"),
      evidence: raw.evidence ? String(raw.evidence) : undefined,
      reportedBy: [reviewerName],
      verifiedBy: [],
      relatedFindings: [],
      createdAt: new Date().toISOString(),
    };
  }

  private normalizeSeverity(value: unknown): SecurityFinding["severity"] {
    const s = String(value).toLowerCase();
    if (s.includes("critical") || s.includes("critis")) return "critical";
    if (s.includes("high") || s.includes("yuksek")) return "high";
    if (s.includes("medium") || s.includes("medium") || s.includes("orta")) return "medium";
    if (s.includes("low") || s.includes("dusuk") || s.includes("d\u00fc\u015f\u00fck")) return "low";
    return "info";
  }

  private parseTextFindings(raw: string, reviewerName: string): SecurityFinding[] {
    const findings: SecurityFinding[] = [];
    const lines = raw.split("\n");
    let current: Partial<SecurityFinding> | null = null;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      if (/^(CRITICAL|HIGH|MEDIUM|LOW|INFO)[:\s]/i.test(trimmed)) {
        if (current?.title) {
          findings.push(this.normalizeFinding(current, findings.length, reviewerName));
        }
        const severityMatch = trimmed.match(/^(CRITICAL|HIGH|MEDIUM|LOW|INFO)/i);
        const severity = severityMatch
          ? this.normalizeSeverity(severityMatch[1])
          : "info";
        const title = trimmed.replace(/^(CRITICAL|HIGH|MEDIUM|LOW|INFO)[:\s]*/i, "");
        current = { title, severity, category: "unknown" };
      } else if (current) {
        if (trimmed.startsWith("File:") || trimmed.startsWith("Location:")) {
          const file = trimmed.replace(/^(File|Location):\s*/i, "");
          const lineMatch = file.match(/:(\d+)/);
          current.location = {
            file: file.replace(/:\d+(-\d+)?$/, ""),
            lineStart: lineMatch ? parseInt(lineMatch[1]) : undefined,
          };
        } else if (trimmed.startsWith("Description:") || trimmed.startsWith("Detail:")) {
          current.description = trimmed.replace(/^(Description|Detail):\s*/i, "");
        } else if (trimmed.startsWith("Impact:")) {
          current.impact = trimmed.replace(/^Impact:\s*/i, "");
        }
      }
    }

    if (current?.title) {
      findings.push(this.normalizeFinding(current, findings.length, reviewerName));
    }

    return findings;
  }
}
