/**
 * Migration Advisor redaction: single place. Analysis/discovery response, JSON/Markdown
 * export and logs use the same rules.
 */
import { redactSecrets } from "../git-safety";

const PATTERNS: Array<[RegExp, string]> = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, "***"],
  [/\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{8,}/g, "***"],
  [/\bwhsec_[A-Za-z0-9]{8,}/g, "***"],
  [/\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}/g, "***"],
  [/\b(?:AKIA|ASIA)[A-Z0-9]{12,}/g, "***"],
  [/\bAIza[A-Za-z0-9_-]{30,}/g, "***"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, "***"],
  [/\bnpm_[A-Za-z0-9]{30,}/g, "***"],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}/g, "***"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "***"],
  // URL userinfo in every scheme (postgres://u:p@, redis://:p@, git+https://t@ ...)
  [/\b[a-z][a-z0-9+.-]*:\/\/[^\s/@"']*:[^\s/@"']*@/gi, "***@"],
  [/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{16,}/g, "$1***"],
  // --password x / --token=x
  [/(--(?:password|passwd|token|secret|api[_-]?key)(?:=|\s+)["']?)[^\s"',;]+/gi, "$1***"],
  // KEY=x, KEY: "x", "password": "x". Bare numbers (file:line) are not masked.
  [
    /((?:api[_-]?key|secret(?:[_-]?key)?|passw(?:or)?d|token|private[_-]?key|access[_-]?key)["']?\s*[=:]\s*["']?)(?!\d+\b|\*\*\*)[^\s"',;&]+/gi,
    "$1***",
  ],
];

export function redactMigrationText(text: string): string {
  let out = redactSecrets(text);
  for (const [pattern, replacement] of PATTERNS) out = out.replace(pattern, replacement);
  return out;
}

/** Masks every string derived from the repo (including nested objects/arrays). */
export function redactDeep<T>(value: T): T {
  if (typeof value === "string") return redactMigrationText(value) as T;
  if (Array.isArray(value)) return value.map((item) => redactDeep(item)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) out[key] = redactDeep(item);
    return out as T;
  }
  return value;
}
