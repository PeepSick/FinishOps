import type {
  SecurityFinding,
  SecurityReadinessResult,
} from "./types";

const SEVERITY_PENALTY: Record<string, number> = {
  critical: 40,
  high: 20,
  medium: 8,
  low: 3,
  info: 0,
};

export function computeSecurityReadiness(findings: SecurityFinding[]): SecurityReadinessResult {
  const unresolved = findings.filter(
    (f) => f.status !== "resolved" && f.status !== "false_positive" && f.status !== "accepted_risk",
  );

  const unresolvedCritical = unresolved.filter((f) => f.severity === "critical").length;
  const unresolvedHigh = unresolved.filter((f) => f.severity === "high").length;
  const confirmedVulns = unresolved.filter((f) => f.status === "confirmed").length;

  let score = 100;
  for (const f of unresolved) {
    score -= SEVERITY_PENALTY[f.severity] || 0;
  }
  score = Math.max(0, score);

  const totalFindings = findings.length;
  const verifiedFindings = findings.filter((f) => f.verifiedBy.length > 0).length;
  const verificationCoverage = totalFindings > 0
    ? Math.round((verifiedFindings / totalFindings) * 100)
    : 100;

  const blocked = unresolvedCritical > 0;
  const blockReasons: string[] = [];
  if (unresolvedCritical > 0) {
    blockReasons.push(`${unresolvedCritical} critical finding(s) unresolved`);
  }
  if (unresolvedHigh > 0) {
    blockReasons.push(`${unresolvedHigh} high finding(s) unresolved`);
  }

  return {
    score,
    breakdown: {
      unresolvedCritical,
      unresolvedHigh,
      confirmedVulns,
      staticAnalysis: 0,
      dependencyVulns: 0,
      exposedSecrets: 0,
      reviewerCoverage: verificationCoverage,
      verificationCoverage,
    },
    blocked,
    blockReasons,
  };
}

export function isReleaseBlocked(findings: SecurityFinding[]): boolean {
  const unresolved = findings.filter(
    (f) => f.status !== "resolved" && f.status !== "false_positive" && f.status !== "accepted_risk",
  );
  return unresolved.some((f) => f.severity === "critical");
}

export function getBlockingFindings(findings: SecurityFinding[]): SecurityFinding[] {
  const unresolved = findings.filter(
    (f) => f.status !== "resolved" && f.status !== "false_positive" && f.status !== "accepted_risk",
  );
  return unresolved.filter((f) => f.severity === "critical" || f.severity === "high");
}
