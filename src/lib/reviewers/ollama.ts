import type {
  ReviewCategory,
  ReviewMode,
  SecurityReviewResult,
} from "../security/types";
import type { SecurityReviewer } from "./base";
import { BaseReviewer } from "./base";
import { httpRequest, validateBaseUrl } from "./http-helper";

const FINDINGS_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      title: { type: "string" },
      category: { type: "string" },
      severity: { type: "string", enum: ["critical", "high", "medium", "low", "info"] },
      confidence: { type: "integer", minimum: 0, maximum: 100 },
      file: { type: "string" },
      lineStart: { type: "integer" },
      lineEnd: { type: "integer" },
      description: { type: "string" },
      impact: { type: "string" },
      evidence: { type: "string" },
    },
    required: ["title", "category", "severity", "confidence", "file", "description", "impact"],
  },
};

function getBaseUrl(): string {
  return process.env.OLLAMA_BASE_URL || "http://localhost:11434";
}

function getModel(): string | undefined {
  return process.env.OLLAMA_MODEL || undefined;
}

function getNumCtx(): number | undefined {
  const raw = Number(process.env.OLLAMA_NUM_CTX);
  return Number.isFinite(raw) && raw > 0 ? raw : undefined;
}

function getThink(): boolean | undefined {
  const raw = process.env.OLLAMA_THINK?.trim().toLowerCase();
  if (raw === "false" || raw === "0") return false;
  if (raw === "true" || raw === "1") return true;
  return undefined;
}

export class OllamaReviewer extends BaseReviewer implements SecurityReviewer {
  name = "ollama";
  label = "Ollama";
  category = "local" as const;

  async isAvailable(): Promise<boolean> {
    const model = getModel();
    if (!model) return false;

    const baseUrl = getBaseUrl();
    if (!validateBaseUrl(baseUrl)) return false;

    try {
      const result = await httpRequest(`${baseUrl}/api/tags`, {
        timeout: 5000,
      });
      if (!result.ok) return false;

      const data = JSON.parse(result.data);
      if (!data.models || !Array.isArray(data.models)) return false;

      return data.models.some(
        (m: { name?: string }) => m.name === model || m.name?.startsWith(model + ":"),
      );
    } catch {
      return false;
    }
  }

  async review(request: {
    mode: ReviewMode;
    category: ReviewCategory;
    files: { path: string; content: string }[];
    prompt: string;
  }): Promise<SecurityReviewResult> {
    const start = Date.now();
    const model = getModel();

    if (!model) {
      return {
        reviewer: this.name,
        findings: [],
        reviewTime: Date.now() - start,
        error: "OLLAMA_MODEL not configured",
      };
    }

    const baseUrl = getBaseUrl();
    if (!validateBaseUrl(baseUrl)) {
      return {
        reviewer: this.name,
        findings: [],
        reviewTime: Date.now() - start,
        error: "Invalid OLLAMA_BASE_URL",
      };
    }

    try {
      const fileContext = request.files
        .map((f) => `--- ${f.path} ---\n${f.content}`)
        .join("\n\n");

      const fullPrompt = `${request.prompt}\n\nAnalyze ONLY these files for security vulnerabilities:\n\n${fileContext}`;

      const result = await httpRequest(`${baseUrl}/api/chat`, {
        method: "POST",
        body: {
          model,
          messages: [
            { role: "system", content: "You are a security reviewer. Return an array of vulnerability findings. Each finding must have: title, category, severity, confidence, file, lineStart, lineEnd, description, impact, evidence." },
            { role: "user", content: fullPrompt },
          ],
          stream: false,
          ...(getThink() !== undefined ? { think: getThink() } : {}),
          format: FINDINGS_SCHEMA,
          options: {
            temperature: 0.1,
            ...(getNumCtx() ? { num_ctx: getNumCtx() } : {}),
          },
        },
        // Reviewer HTTP budget (FINISHOPS_REVIEW_TIMEOUT_MS) — local models
        // routinely need far more than the 2-minute default.
      });

      if (!result.ok) {
        return {
          reviewer: this.name,
          findings: [],
          reviewTime: Date.now() - start,
          error: result.error || "Ollama request failed",
        };
      }

      const data = JSON.parse(result.data);
      const output = data.message?.content || "";

      const findings = this.parseFindings(output, this.name);
      const provenance = { adapter: "ollama", model: data.model || model, modelProvider: "Ollama" };

      return {
        reviewer: this.name,
        findings,
        reviewTime: Date.now() - start,
        provenance,
      };
    } catch {
      return {
        reviewer: this.name,
        findings: [],
        reviewTime: Date.now() - start,
        error: "Ollama review failed",
      };
    }
  }
}
