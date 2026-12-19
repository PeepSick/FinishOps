import type { ReviewCategory, ReviewMode } from "./types";

const BASE_SECURITY_INSTRUCTIONS = `You are an independent security reviewer. Your job is to identify potential vulnerabilities in the provided source code.

CRITICAL OUTPUT RULES:
- Return ONLY a valid JSON array. Nothing else.
- Do NOT explain your reasoning.
- Do NOT use markdown fences or code blocks.
- Do NOT write any text before or after the JSON array.
- Do NOT say "Here are the findings" or similar preamble.
- If no findings, return exactly: []

OUTPUT FORMAT (valid JSON array only):
[
  {
    "title": "Short title of the finding",
    "category": "category name",
    "severity": "critical|high|medium|low|info",
    "confidence": 0-100,
    "file": "path/to/file.ts",
    "lineStart": 42,
    "lineEnd": 45,
    "description": "Detailed description of the vulnerability",
    "impact": "What could happen if this is exploited",
    "evidence": "Relevant code snippet or observation"
  }
]

REVIEW RULES:
- Do NOT assume code is secure. Look for actual vulnerabilities.
- Report findings with specific file paths and line numbers when possible.
- Classify severity: critical, high, medium, low, info.
- Provide evidence for each finding.`;

const CATEGORY_PROMPTS: Record<ReviewCategory, string> = {
  authentication: `${BASE_SECURITY_INSTRUCTIONS}

FOCUS AREAS — Authentication & Authorization:
- Missing authorization checks
- Privilege escalation
- Insecure Direct Object References (IDOR)
- Authentication bypass
- Broken access control
- Session management issues
- Role validation gaps
- Missing ownership verification
- Improper access control on API endpoints
- JWT/token validation weaknesses`,

  input_security: `${BASE_SECURITY_INSTRUCTIONS}

FOCUS AREAS — Input & Data Security:
- SQL injection
- Command injection
- Cross-Site Scripting (XSS)
- Path traversal
- Unsafe deserialization
- Server-Side Request Forgery (SSRF)
- Input validation gaps
- LDAP injection
- XML External Entity (XXE)
- NoSQL injection`,

  secrets_exposure: `${BASE_SECURITY_INSTRUCTIONS}

FOCUS AREAS — Secrets & Exposure:
- Exposed secrets or API keys
- Sensitive data exposure
- Insecure error handling (stack traces, debug info)
- Logging sensitive information
- Configuration exposure
- Hardcoded credentials
- Missing encryption
- Insecure file permissions
- Sensitive data in responses
- Debug endpoints in production`,

  full: `${BASE_SECURITY_INSTRUCTIONS}

COMPREHENSIVE SECURITY REVIEW — Cover ALL areas:
- Authentication & Authorization (missing checks, IDOR, privilege escalation, broken access control)
- Input & Data Security (SQL injection, XSS, command injection, path traversal, SSRF)
- Secrets & Exposure (hardcoded secrets, sensitive data leaks, insecure error handling)
- Configuration Security (insecure defaults, missing security headers, debug mode)
- Cryptography (weak algorithms, improper key management)
- Dependency vulnerabilities
- Race conditions
- Denial of service vectors`,
};

const MODE_SUFFIX: Record<ReviewMode, string> = {
  quick: "\n\nThis is a QUICK review. Focus on the most critical issues only. Be fast and decisive.",
  standard: "\n\nThis is a STANDARD review. Be thorough but efficient.",
  deep: "\n\nThis is a DEEP pre-release review. Be extremely thorough. Check every endpoint, every input, every auth check. Leave no stone unturned.",
};

export function buildSecurityPrompt(
  category: ReviewCategory,
  mode: ReviewMode,
): string {
  const base = CATEGORY_PROMPTS[category] || CATEGORY_PROMPTS.full;
  const suffix = MODE_SUFFIX[mode] || "";
  return base + suffix;
}

export function buildVerificationPrompt(
  findingTitle: string,
  findingDescription: string,
  findingFile: string,
): string {
  return `You are an independent security verifier. An automated system has identified a potential security issue and needs you to verify it.

IMPORTANT: Do NOT assume the finding is correct. Analyze the source code independently.

Original finding:
- Title: ${findingTitle}
- Description: ${findingDescription}
- File: ${findingFile}

Classify your verification result as one of:
- "confirmed": The vulnerability exists as described
- "likely": The vulnerability probably exists but needs more investigation
- "uncertain": Cannot determine if the vulnerability exists
- "false_positive": The finding is incorrect

Output MUST be valid JSON:
{
  "result": "confirmed|likely|uncertain|false_positive",
  "explanation": "Detailed explanation of your analysis"
}`;
}
