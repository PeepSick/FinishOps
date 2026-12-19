import type {
  CrossVerification,
  FindingStatus,
  SecurityFinding,
  SecurityReviewResult,
} from "./types";
import { buildVerificationPrompt } from "./prompt-builder";
import { getAvailableReviewers } from "../reviewers/registry";

export async function verifyFinding(
  finding: SecurityFinding,
  sourceFiles: { path: string; content: string }[],
  excludeReviewer?: string,
): Promise<CrossVerification | null> {
  const available = await getAvailableReviewers();
  const verifiers = available.filter(
    (r) =>
      !finding.reportedBy.includes(r.reviewer.name) &&
      r.reviewer.name !== excludeReviewer,
  );

  if (verifiers.length === 0) return null;

  const verifier = verifiers[0];
  const prompt = buildVerificationPrompt(
    finding.title,
    finding.description,
    finding.location.file,
  );

  const targetFile = sourceFiles.find((f) => f.path === finding.location.file);
  const files = targetFile ? [targetFile] : sourceFiles.slice(0, 5);

  const result = await verifier.reviewer.review({
    mode: "quick",
    category: "full",
    files,
    prompt,
  });

  if (result.error || result.findings.length === 0) {
    return {
      findingId: finding.id,
      verifier: verifier.reviewer.name,
      result: "uncertain",
      explanation: result.error || "Could not determine verification result",
      timestamp: new Date().toISOString(),
    };
  }

  const verificationResult = parseVerificationOutput(result);

  return {
    findingId: finding.id,
    verifier: verifier.reviewer.name,
    result: verificationResult.result,
    explanation: verificationResult.explanation,
    timestamp: new Date().toISOString(),
  };
}

function parseVerificationOutput(
  result: SecurityReviewResult,
): { result: CrossVerification["result"]; explanation: string } {
  try {
    const firstFinding = result.findings[0];
    if (!firstFinding) {
      return { result: "uncertain", explanation: "No verification output" };
    }

    const desc = firstFinding.description.toLowerCase();
    if (desc.includes("confirmed") || desc.includes("vulnerability exists")) {
      return { result: "confirmed", explanation: firstFinding.description };
    }
    if (desc.includes("likely") || desc.includes("probably")) {
      return { result: "likely", explanation: firstFinding.description };
    }
    if (desc.includes("false positive") || desc.includes("not a vulnerability")) {
      return { result: "false_positive", explanation: firstFinding.description };
    }
    return { result: "uncertain", explanation: firstFinding.description };
  } catch {
    return { result: "uncertain", explanation: "Failed to parse verification output" };
  }
}

export function applyVerification(
  finding: SecurityFinding,
  verification: CrossVerification,
): SecurityFinding {
  const verifiedBy = [...finding.verifiedBy];
  if (!verifiedBy.includes(verification.verifier)) {
    verifiedBy.push(verification.verifier);
  }

  const status = deriveStatus(finding, verification);

  return {
    ...finding,
    status,
    verifiedBy,
  };
}

function deriveStatus(
  finding: SecurityFinding,
  verification: CrossVerification,
): FindingStatus {
  if (finding.status === "resolved" || finding.status === "accepted_risk") {
    return finding.status;
  }

  const allVerifiers = finding.verifiedBy.length + 1;
  const confirmedCount =
    (finding.status === "confirmed" ? 1 : 0) +
    (verification.result === "confirmed" ? 1 : 0);

  if (confirmedCount >= 2 || (confirmedCount >= 1 && allVerifiers >= 2)) {
    return "confirmed";
  }

  if (verification.result === "confirmed") return "likely";
  if (verification.result === "likely") return "likely";
  if (verification.result === "false_positive") return "uncertain";
  return "uncertain";
}

export function classifyFindings(
  findings: SecurityFinding[],
): {
  confirmed: SecurityFinding[];
  likely: SecurityFinding[];
  uncertain: SecurityFinding[];
  falsePositives: SecurityFinding[];
  unique: SecurityFinding[];
  consensus: SecurityFinding[];
} {
  const confirmed = findings.filter((f) => f.status === "confirmed");
  const likely = findings.filter((f) => f.status === "likely");
  const uncertain = findings.filter((f) => f.status === "uncertain");
  const falsePositives = findings.filter((f) => f.status === "false_positive");

  const unique = findings.filter((f) => f.reportedBy.length === 1);
  const consensus = findings.filter((f) => f.reportedBy.length >= 2);

  return { confirmed, likely, uncertain, falsePositives, unique, consensus };
}
