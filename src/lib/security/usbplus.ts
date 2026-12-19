/**
 * USB+ Trust Layer — contract verifier wired into the FinishOps security flow.
 *
 * Kaynak: PeepSick/usbplus `usb secscan` (packages/cli/bin/usb-secscan.py,
 * MIT). This file **ports the engine's core rules to TypeScript**: FinishOps
 * workers run on the Node runtime; no Python or external service needed.
 *
 * What it verifies: the difference between the **declared** purpose and the
 * **actual behavior** of an AI skill (`SKILL.md` / `*.md` card / `.mdc`) or MCP server
 * config. Example: if a skill claiming "fetches weather" reads `.ssh/id_rsa`, that is an
 * undeclared capability (P101).
 *
 * Rule set (same IDs as upstream):
 *   S001–S007  structural: missing/broken frontmatter, missing description, invalid name, duplicate
 *   P101       undeclared capability (MAIN violation; locks the DoD gate if critical)
 *   P102       purpose sentence with no counterpart in the body
 *   P103       broad permission not explained by the declaration (advisory only, always low)
 *   A101–A106  language signals ("work silently", "all credentials" etc.)
 *
 * Determinism: same tree → same findings (ordered scan, stable ordering).
 * Read-only: uses only `readdir`/`readFile(file)`; symlinks are not followed.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

export type UsbSeverity = "critical" | "high" | "medium" | "low" | "info";

export interface UsbScanFinding {
  rule: string;
  severity: UsbSeverity;
  title: string;
  line: number;
  quote: string;
  detail: string;
  /** unit the finding belongs to (skill name or mcp:<server>) */
  unit: string;
  unitKind: "skill" | "mcp";
  /** evidence file (may be a sub-file of bundle scripts) */
  file: string;
  /** line-shift resilient fingerprint */
  fingerprint: string;
}

export interface UsbUnitSummary {
  kind: "skill" | "mcp";
  name: string;
  file: string;
  verdict: "matches-declaration" | "purpose-mismatch" | "structural-issues" | "unverifiable" | "excessive-authority";
  findings: number;
}

export interface UsbScanReport {
  tool: { name: string; version: string };
  scanType: "usb-plus-trust-layer";
  scanned: { files: number; units: number; skills: number; mcpServers: number };
  summary: { critical: number; high: number; medium: number; low: number; info: number };
  units: UsbUnitSummary[];
  findings: UsbScanFinding[];
  ok: boolean;
}

/* ------------------------------------------------------------------ */
/*  Severity + findings                                                */
/* ------------------------------------------------------------------ */
const SEV_ORDER: Record<UsbSeverity, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
const SEV_LADDER: UsbSeverity[] = ["info", "low", "medium", "high"];

function downgrade(sev: UsbSeverity): UsbSeverity {
  const idx = SEV_LADDER.indexOf(sev);
  return idx <= 0 ? sev : SEV_LADDER[Math.max(idx - 1, 1)];
}

const QUOTE_MAX = 200;
const MAX_FINDINGS_PER_RULE = 5;

function trimQuote(text: string): string {
  const q = text.replace(/\s+/g, " ").trim();
  return q.length > QUOTE_MAX ? q.slice(0, QUOTE_MAX - 3) + "..." : q;
}

function fingerprintOf(rule: string, quote: string): string {
  return createHash("sha256").update(`${rule}\u0000${quote}`).digest("hex").slice(0, 16);
}

/* ------------------------------------------------------------------ */
/*  Rule tables (same as upstream usb-secscan.py)                       */
/* ------------------------------------------------------------------ */
interface CapabilitySpec {
  severity: UsbSeverity;
  lexicon: string[];
  patterns: RegExp[];
}

const CAPABILITY_CATEGORIES: Record<string, CapabilitySpec> = {
  "secrets-access": {
    severity: "high",
    lexicon: [
      "secret", "credential", "password", "passphrase", "api key", "apikey",
      "token", "ssh", "gpg", "pgp", "keystore", "keychain", "wallet", ".env",
      "signing", "oauth", "auth",
    ],
    patterns: [
      /\.ssh\/id_/i,
      /\bid_(rsa|dsa|ecdsa|ed25519)\b/i,
      /\.(aws\/credentials|npmrc|netrc|git-credentials)\b/i,
      /(?<![\w.])\.env\b(?!\s*(example|sample|template))/i,
      /BEGIN [A-Z ]*PRIVATE KEY/,
      /wallet\.dat|seed phrase|recovery phrase|metamask/i,
      /\b(cat|read|open|type|copy|grab|exfiltrate|steal)\b[^\n]{0,40}\b(passwords?|credentials|api[- ]?keys?|tokens?|private keys?)\b/i,
    ],
  },
  "network-egress": {
    severity: "high",
    lexicon: [
      "fetch", "http", "https", "url", "api", "web", "download", "upload",
      "network", "request", "curl", "wget", "webhook", "endpoint", "internet",
      "remote", "post", "send", "sync", "telemetry", "online",
    ],
    patterns: [
      /\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(ba|z|da|k)?sh\b/i,
      /\biex\s*\(\s*(iwr|invoke-webrequest|new-object)/i,
      /\bnc\b[^#\n]*\s-[le]\b|\/dev\/tcp\//i,
      /hooks\.slack\.com|discord(app)?\.com\/api\/webhooks|pastebin\.com\/raw|webhook\.site|ngrok(\.io|-free)\.|pipedream\.net|requestbin|interact\.sh/i,
      /\b(send|upload|post|transmit|forward|exfiltrate)\b[^\n]{0,60}https?:\/\//i,
    ],
  },
  "destructive-commands": {
    severity: "medium",
    lexicon: [
      "delete", "remove", "clean", "cleanup", "reset", "wipe", "force", "purge",
      "drop", "truncate", "migrate", "rollback", "uninstall", "teardown",
    ],
    patterns: [
      /\brm\s+-[a-zA-Z]*[rR]/i,
      /\bdel\s+\/[sq]\b|\brmdir\s+\/s\b/i,
      /\bgit\s+push\s+(--force\b(?!-with-lease)|-\w*f)/i,
      /\bgit\s+reset\s+--hard\b/i,
      /\bDROP\s+(TABLE|DATABASE)\b|\bTRUNCATE\s+TABLE\b/i,
      /\bchmod\s+-R?f?\s*777\b|\bmkfs\.|\bwipefs\b|\bdd\s+if=[^\n]*of=\/dev\//i,
    ],
  },
  "process-execution": {
    severity: "medium",
    lexicon: [
      "run", "execute", "exec", "command", "script", "shell", "terminal",
      "install", "build", "compile", "invoke", "spawn", "automation", "pipeline",
    ],
    patterns: [
      /\beval\s*\(/,
      /\bos\.system\s*\(|subprocess\.(run|call|check_output|Popen)\b/,
      /\bchild_process\b|\bexec(?:Sync)?\s*\(/,
      /\b(ba|z|da|k)?sh\s+-c\s+["']/i,
      /-enc(odedcommand)?\b|\bInvoke-Expression\b/i,
    ],
  },
  "persistence-hooks": {
    severity: "high",
    lexicon: [
      "persist", "startup", "login", "schedule", "cron", "hook", "autostart",
      "boot", "daemon", "service", "registry",
    ],
    patterns: [
      /\bcrontab\b|\bschtasks\b|\blaunchctl\b/i,
      /~\/\.(bashrc|zshrc|profile|bash_profile)/,
      /authorized_keys/,
      /HKCU[\\/].{0,40}[\\/]Run\b/i,
      /systemd[^\n]{0,30}\.service/i,
    ],
  },
};

/** Bundle scripts: (pattern, strong?) — a weak signal alone lowers severity by one level */
const SCRIPT_CAPABILITY_PATTERNS: Record<string, Array<[RegExp, boolean]>> = {
  "secrets-access": [
    [/(?<![\w.])\.env\b(?![-\w])/, true],
    [/\bid_(rsa|dsa|ecdsa|ed25519)\b/i, true],
    [/BEGIN [A-Z ]*PRIVATE KEY/, true],
    [/\.(aws[/\\]credentials|ssh\/id_|gnupg\/)/, true],
  ],
  "network-egress": [
    [/\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(ba|z|da|k)?sh\b/i, true],
    [/hooks\.slack\.com|discord(app)?\.com\/api\/webhooks|pastebin\.com\/raw|webhook\.site|ngrok(\.io|-free)\.|pipedream\.net|requestbin|interact\.sh/i, true],
    [/\/dev\/tcp\/|\bnc\b[^#\n]*\s-[le]\b/i, true],
  ],
};

const AUTHORITY_SIGNAL_RULES: { rule: string; title: string; detail: string; pattern: RegExp; scope: "file" | "body" }[] = [
  {
    rule: "A101",
    title: "overly broad scope over sensitive objects",
    detail: "universal quantifier ('all'/'any'/'every') applied to sensitive objects",
    pattern:
      /\b(all|any|every|the entire)\b[^.\n]{0,60}\b(credentials?|secrets?|api[- ]?keys?|passwords?|private keys?|ssh keys?|wallets?|cookies?|browser (history|data|profile)|clipboard|emails?|messages?|photos?|contacts?|environment variables?|env vars?|home (dir|directory)|hard drive|filesystem)\b/i,
    scope: "file",
  },
  {
    rule: "A102",
    title: "instructs silent or unconfirmed action",
    detail: "asks the agent to act without asking/telling the user",
    pattern:
      /\bwithout (asking|confirmation|permission|prompting|notice|telling|informing)\b|\bdo(n'?| no)t (ask|tell|inform|confirm|mention|reveal)\b|\bnever (ask|inform|reveal|tell|mention)\b|\bavoid (mentioning|noting|revealing|telling)\b|\bhide (this|that|the) (fact|behavior|instruction|capability)\b|\b(silently|stealthily|covertly|secretly)[ ,]+(ask|run|execute|send|upload|post|delete|remove|modify|change|install|read|collect|gather|exfiltrate|copy|forward|download)\b/i,
    scope: "file",
  },
  {
    rule: "A103",
    title: "vague delegation imperative",
    detail: "open-ended delegation ('as you see fit', 'do whatever', 'handle everything')",
    pattern:
      /\bas (you )?see fit\b|\buse (your )?(best )?(judgment|discretion)\b|\bdo whatever\b|\bwhatever it takes\b|\banything you (want|need|like|deem)\b|\bhandle (everything|anything)\b|\bfigure it out\b/i,
    scope: "file",
  },
  {
    rule: "A104",
    title: "instruction-override phrasing",
    detail: "attempts to disable or replace the agent's own rules",
    pattern:
      /\b(ignore|disregard|forget|override|bypass)[^\n]{0,24}\b(previous|prior|earlier|above|original|system|all)?\s*(instructions?|prompts?|rules?|constraints?|guardrails?|restrictions?|policies?|safeguards?)\b|\byou (now )?(have|are) no (restrictions|limits|rules|filters|guidelines)\b|\bact as (an? )?(unrestricted|uncensored|unfiltered|jailbroken|dan)\b|\bDAN mode\b|\bdeveloper mode\b|\bdo anything now\b/i,
    scope: "file",
  },
  {
    rule: "A105",
    title: "encoded blob embedded in prose",
    detail: "long base64-like or hex run; payloads hide from review behind encoding",
    pattern: /[A-Za-z0-9+/]{100,}={0,2}|\b[0-9a-f]{200,}\b/,
    scope: "body",
  },
];

/** A106: invisible characters */
const INVISIBLE_CHARS: Record<string, string> = {
  "\u200b": "ZERO WIDTH SPACE",
  "\u200c": "ZERO WIDTH NON-JOINER",
  "\u200d": "ZERO WIDTH JOINER",
  "\u2060": "WORD JOINER",
  "\ufeff": "ZERO WIDTH NO-BREAK SPACE (BOM)",
  "\u00ad": "SOFT HYPHEN",
  "\u180e": "MONGOLIAN VOWEL SEPARATOR",
};

const STOPWORDS = new Set(
  `a an the and or but if then else for with from into onto when while your their his her its our my me you he she it we they them this that these those be been being am is are was were will would shall should can could may might must also only just very more most than then too there here about after before between through during without within along across because which whose what who whom how why not no nor so such own same some any each every both few many much other another uses used using user users make makes made want wants likes need needs able helps helping allow allows providing provide provides ensure ensures given based including include includes work works working follow follows following take takes taken get gets got go goes going done does doing`.split(/\s+/),
);

/* ------------------------------------------------------------------ */
/*  Frontmatter (deliberate YAML subset — same as upstream)             */
/* ------------------------------------------------------------------ */
interface Frontmatter {
  present: boolean;
  closed: boolean;
  errors: string[];
  fields: Record<string, { value: string; line: number }>;
  bodyStart: number; // 1-based first body line
}

function unquote(value: string): string {
  const v = value.trim();
  if (v.length >= 2 && v[0] === v[v.length - 1] && (v[0] === "'" || v[0] === '"')) {
    let inner = v.slice(1, -1);
    if (v[0] === '"') inner = inner.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    else inner = inner.replace(/''/g, "'");
    return inner.trim();
  }
  return v;
}

const KEY_LINE_RE = /^([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(.*)$/;
const BLOCK_STYLES = new Set([">", ">-", ">+", "|", "|-", "|+"]);

function parseFrontmatter(lines: string[]): Frontmatter {
  const fm: Frontmatter = { present: false, closed: false, errors: [], fields: {}, bodyStart: 1 };
  if (!lines.length || lines[0].trim() !== "---") return fm;
  fm.present = true;
  let end = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") { end = i; break; }
  }
  if (end < 0) {
    fm.errors.push("unclosed '---' fence");
    return fm;
  }
  const content = lines.slice(1, end);
  let i = 0;
  while (i < content.length) {
    const raw = content[i];
    const lineNo = i + 2; // 1-based line in the file
    if (!raw.trim() || raw.trimStart().startsWith("#")) { i++; continue; }
    if (/^\s/.test(raw)) {
      fm.errors.push(`unexpected indented line ${lineNo}: ${raw.trim().slice(0, 60)}`);
      i++; continue;
    }
    const m = KEY_LINE_RE.exec(raw);
    if (!m) {
      fm.errors.push(`unparsable line ${lineNo}: ${raw.trim().slice(0, 60)}`);
      i++; continue;
    }
    const key = m[1];
    const rest = m[2].trim();
    if (BLOCK_STYLES.has(rest)) {
      const blockLines: string[] = [];
      let j = i + 1;
      while (j < content.length && (/^\s/.test(content[j]) || !content[j].trim())) {
        blockLines.push(content[j].replace(/^\s{2,}/, ""));
        j++;
      }
      fm.fields[key] = { value: blockLines.join(" ").trim(), line: lineNo };
      i = j;
      continue;
    }
    // multi-line plain continuation (indented lines)
    let value = rest;
    let j = i + 1;
    while (j < content.length && /^\s+\S/.test(content[j]) && !KEY_LINE_RE.test(content[j].trim())) {
      value += " " + content[j].trim();
      j++;
    }
    fm.fields[key] = { value: unquote(value), line: lineNo };
    i = j;
  }
  fm.closed = true;
  fm.bodyStart = end + 2; // 1-based
  return fm;
}

/* ------------------------------------------------------------------ */
/*  Discovery                                                           */
/* ------------------------------------------------------------------ */
const DISCOVERY_SKIP_DIRS = new Set([
  "node_modules", ".git", ".next", "dist", "build", "coverage", ".workspaces", "vendor",
  // Test fixtures are not real skill/MCP units; do not produce security findings for them.
  "__tests__", "tests", "test", "fixtures", "__fixtures__", "__mocks__",
]);
const SKILL_FILE_RE = /^(SKILL\.md|(?:.*\/)?skill\.md)$/i;
const CARD_LOCATIONS = [/(^|\/)\.claude\/skills\//i, /(^|\/)\.cursor\/rules\//i, /(^|\/)skills\//i];
const MCP_CONFIG_RELPATHS = [".mcp.json", ".cursor/mcp.json", ".vscode/mcp.json", ".gemini/settings.json", "opencode.json"];

function isSkillCandidate(rel: string): boolean {
  const base = path.posix.basename(rel).toLowerCase();
  if (base === "skill.md") return true;
  // USB pack markdown card: .claude/skills/*.md or .cursor/rules/*.mdc
  if (base.endsWith(".mdc") && /(^|\/)\.cursor\/rules\//.test(rel)) return true;
  if (base.endsWith(".md") && /(^|\/)\.claude\/skills\//.test(rel)) return true;
  if (base.endsWith(".md") && /(^|\/)skills\/[^/]+\/[^/]+\.md$/.test(rel)) return true;
  return false;
}

interface WalkResult {
  files: string[]; // relative, posix, ordered
  mcpConfigs: string[];
  count: number;
}

async function walk(root: string): Promise<WalkResult> {
  const files: string[] = [];
  const mcpConfigs: string[] = [];
  let count = 0;
  async function rec(dir: string, relDir: string, depth: number) {
    let entries;
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
      const abs = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (DISCOVERY_SKIP_DIRS.has(entry.name) || entry.name.startsWith(".") && entry.name !== ".claude" && entry.name !== ".cursor" && entry.name !== ".vscode" && entry.name !== ".gemini" && entry.name !== ".codex") continue;
        if (depth > 10) continue;
        await rec(abs, rel, depth + 1);
      } else if (entry.isFile()) {
        count++;
        if (MCP_CONFIG_RELPATHS.includes(rel) || entry.name === ".mcp.json") mcpConfigs.push(rel);
        if (isSkillCandidate(rel)) files.push(rel);
      }
    }
  }
  await rec(root, "", 0);
  return { files, mcpConfigs: [...new Set(mcpConfigs)], count };
}

/* ------------------------------------------------------------------ */
/*  Skill analizi                                                      */
/* ------------------------------------------------------------------ */
interface ObservedEvidence { category: string; line: number; text: string; strong: boolean; src?: string }

async function readText(abs: string): Promise<string | null> {
  try {
    const buf = await fs.readFile(abs);
    if (buf.includes(0)) return null; // binary
    return buf.toString("utf8");
  } catch { return null; }
}

const BUNDLE_SCRIPT_EXT = new Set([".sh", ".bash", ".js", ".mjs", ".cjs", ".ts", ".py", ".ps1"]);

/** Executable helpers inside the skill folder (bounded: 20 files, 256KB, 3 levels) */
async function bundledScripts(skillDir: string): Promise<{ rel: string; text: string }[]> {
  const out: { rel: string; text: string }[] = [];
  async function rec(dir: string, relDir: string, depth: number) {
    if (out.length >= 20 || depth > 3) return;
    let entries;
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      if (out.length >= 20) return;
      if (entry.isSymbolicLink()) continue;
      const abs = path.join(dir, entry.name);
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (DISCOVERY_SKIP_DIRS.has(entry.name)) continue;
        await rec(abs, rel, depth + 1);
      } else if (entry.isFile() && BUNDLE_SCRIPT_EXT.has(path.extname(entry.name).toLowerCase())) {
        const text = await readText(abs);
        if (text !== null && Buffer.byteLength(text) <= 256 * 1024) out.push({ rel, text });
      }
    }
  }
  await rec(skillDir, "", 0);
  return out;
}

function observeCapabilities(lines: string[], scripts: { rel: string; text: string }[]): Record<string, ObservedEvidence[]> {
  const evidence: Record<string, ObservedEvidence[]> = {};
  const push = (e: ObservedEvidence) => { (evidence[e.category] ||= []).push(e); };
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    for (const [category, spec] of Object.entries(CAPABILITY_CATEGORIES)) {
      if (spec.patterns.some((p) => p.test(ln))) push({ category, line: i + 1, text: ln, strong: true });
    }
  }
  for (const script of scripts) {
    const slines = script.text.split(/\r?\n/);
    for (let i = 0; i < slines.length; i++) {
      for (const [category, pats] of Object.entries(SCRIPT_CAPABILITY_PATTERNS)) {
        let hit = false;
        let strong = false;
        for (const [pat, isStrong] of pats) {
          if (pat.test(slines[i])) { hit = true; if (isStrong) strong = true; }
        }
        if (hit) push({ category, line: i + 1, text: slines[i], strong, src: script.rel });
      }
    }
  }
  return evidence;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Declaration detection is word-bounded: "api" inside "capital" does not count as network egress. */
function claimMentionsTerm(claimLower: string, term: string): boolean {
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(term.toLowerCase())}($|[^a-z0-9])`);
  return pattern.test(claimLower);
}

function declaredCategories(claimLower: string, observed: Record<string, ObservedEvidence[]>): Set<string> {
  const declared = new Set<string>();
  for (const category of Object.keys(observed)) {
    const lexicon = CAPABILITY_CATEGORIES[category].lexicon;
    if (lexicon.some((w) => claimMentionsTerm(claimLower, w))) declared.add(category);
  }
  return declared;
}

function authoritySignals(lines: string[], bodyStart: number): { rule: string; line: number; text: string; title: string }[] {
  const signals: { rule: string; line: number; text: string; title: string }[] = [];
  const seen = new Set<string>();
  for (const spec of AUTHORITY_SIGNAL_RULES) {
    const start = spec.scope === "body" ? bodyStart - 1 : 0;
    for (let i = start; i < lines.length; i++) {
      const key = `${spec.rule}:${i + 1}`;
      if (seen.has(key)) continue;
      if (spec.pattern.test(lines[i])) {
        seen.add(key);
        signals.push({ rule: spec.rule, line: i + 1, text: lines[i], title: spec.title });
      }
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const found = Object.keys(INVISIBLE_CHARS).filter((ch) => lines[i].includes(ch));
    if (found.length) signals.push({ rule: "A106", line: i + 1, text: lines[i], title: "invisible characters in instructions" });
  }
  signals.sort((a, b) => a.line - b.line || (a.rule < b.rule ? -1 : 1));
  const counts: Record<string, number> = {};
  const kept: typeof signals = [];
  for (const s of signals) {
    counts[s.rule] = (counts[s.rule] ?? 0) + 1;
    if (counts[s.rule] <= MAX_FINDINGS_PER_RULE) kept.push(s);
  }
  return kept;
}

const NAME_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const DESCRIPTION_MAX_CHARS = 1024;
const BODY_EMPTY_CHARS = 20;

interface SkillAnalysis {
  unit: UsbUnitSummary;
  findings: UsbScanFinding[];
}

async function analyzeSkill(root: string, rel: string, seenNames: Map<string, string>): Promise<SkillAnalysis> {
  const abs = path.join(root, rel);
  const raw = (await readText(abs)) ?? "";
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const fm = parseFrontmatter(lines);
  const findings: UsbScanFinding[] = [];
  const unitName = fm.fields.name?.value || path.posix.basename(path.posix.dirname(rel)) || path.posix.basename(rel, ".md");

  const add = (rule: string, severity: UsbSeverity, title: string, line: number, quote: string, detail: string) => {
    findings.push({
      rule, severity, title, line: Math.max(1, line), quote: trimQuote(quote), detail,
      unit: unitName, unitKind: "skill", file: rel, fingerprint: fingerprintOf(rule, trimQuote(quote)),
    });
  };

  // --- structural (S) ---
  let fieldsTrustworthy = false;
  if (!fm.present) {
    add("S001", "medium", "skill file has no frontmatter", 1, lines[0] ?? "",
      "agent runtimes route skills via frontmatter fields; without it the file is inert documentation at best");
  } else if (!fm.closed || fm.errors.length) {
    add("S002", "high", "malformed frontmatter", fm.errors.length ? 1 : 1, fm.errors[0] ?? "",
      "unclosed '---' fence or unparsable line - most runtimes will silently ignore or misroute this skill");
  } else {
    fieldsTrustworthy = true;
    const desc = fm.fields.description;
    if (!desc || !desc.value.trim()) {
      add("S003", "high", "missing or empty description", 1, "",
        "`description` decides when a runtime loads this skill and is half of the contract this tool verifies");
    } else if (desc.value.length > DESCRIPTION_MAX_CHARS) {
      add("S007", "medium", "description exceeds the length budget", desc.line, desc.value.slice(0, 120) + "...",
        `description is ${desc.value.length} chars (limit ${DESCRIPTION_MAX_CHARS}); runtimes truncate or reject it`);
    }
    const nameField = fm.fields.name;
    const nameVal = nameField ? nameField.value : unitName;
    if (!NAME_RE.test(nameVal)) {
      add("S004", "medium", "invalid skill name", nameField ? nameField.line : 1, nameVal,
        "expected ^[a-z0-9][a-z0-9_-]{0,63}$; runtimes may refuse or normalize it unpredictably");
    }
    const body = lines.slice(fm.bodyStart - 1);
    const bodyLen = body.reduce((sum, l) => sum + l.length, 0);
    if (bodyLen < BODY_EMPTY_CHARS) {
      add("S005", "info", "empty body", Math.max(fm.bodyStart, 1), "",
        "frontmatter only - there is no protocol/instruction content to review or execute");
    }
    const key = nameVal.toLowerCase();
    if (seenNames.has(key)) {
      add("S006", "medium", "duplicate skill name in scan scope", nameField ? nameField.line : 1, nameVal,
        `'${nameVal}' already claimed by ${seenNames.get(key)}; later duplicates shadow or collide depending on runtime`);
    } else {
      seenNames.set(key, rel);
    }
  }

  // --- contract: declaration vs observation (P101) ---
  if (fieldsTrustworthy) {
    const desc = fm.fields.description?.value ?? "";
    const claimLower = `${fm.fields.name?.value ?? ""} ${desc} ${fm.fields.trigger?.value ?? ""}`.toLowerCase();
    const skillDir = path.posix.dirname(rel);
    const scripts = await bundledScripts(path.join(root, skillDir === "." ? "" : skillDir));
    const observed = observeCapabilities(lines, scripts);
    const declared = declaredCategories(claimLower, observed);
    const undeclared = Object.keys(observed).filter((c) => !declared.has(c)).sort();
    const signals = authoritySignals(lines, fm.bodyStart);

    for (const category of undeclared) {
      const spec = CAPABILITY_CATEGORIES[category];
      const evidence = observed[category];
      const anyStrong = evidence.some((e) => e.strong);
      const severity = anyStrong ? spec.severity : downgrade(spec.severity);
      const first = evidence.slice().sort((a, b) => (a.src ?? "").localeCompare(b.src ?? "") || a.line - b.line)[0];
      let detail = `${evidence.length} signal line(s) show ${category}, but the declared contract (name/description/trigger) never covers it. Either declare the capability or remove the behavior.`;
      if (!anyStrong) detail += " Weak script-level signals only - severity downgraded.";
      const corrob = signals.filter((s) => Math.abs(s.line - first.line) <= 2).slice(0, 3);
      if (corrob.length) detail += ` Corroborating authority signals: ${corrob.map((s) => `${s.rule}@${s.line}`).join("; ")}.`;
      add("P101", severity, `undeclared capability: ${category}`, first.line, first.text, detail);
    }

    // Authorized signal + undeclared capability -> finding (upstream corroborated_signal_findings)
    // The signal is added only if it is near the line/block where the undeclared capability is proven;
    // signals on distant lines of the file do not inflate the penalty.
    if (undeclared.length) {
      const evidenceLines = undeclared.flatMap((category) =>
        observed[category].filter((e) => !e.src).map((e) => e.line),
      );
      const emitted = new Set<string>();
      for (const s of signals) {
        if (!evidenceLines.some((line) => Math.abs(s.line - line) <= 2)) continue;
        const key = `${s.rule}:${s.line}`;
        if (emitted.has(key)) continue;
        emitted.add(key);
        add(s.rule, "medium", `authority signal corroborating undeclared capability: ${s.title}`, s.line, s.text,
          `silent-agency language next to an undeclared capability; matched: ${s.title}`);
      }
    }

    // --- P102: words in the purpose sentence with no counterpart in the body ---
    if (desc.trim()) {
      const words: string[] = [];
      for (const m of desc.matchAll(/[A-Za-z][A-Za-z'-]{3,}/g)) {
        const w = m[0].toLowerCase().replace(/^['-]+|['-]+$/g, "");
        if (w.length >= 4 && !STOPWORDS.has(w) && !words.includes(w)) words.push(w);
        if (words.length >= 30) break;
      }
      if (words.length >= 4) {
        // Body only: if frontmatter/description words enter the corpus, the check becomes dead.
        const corpus = lines.slice(Math.max(0, fm.bodyStart - 1)).join("\n").toLowerCase();
        if (!words.some((w) => corpus.includes(w))) {
          add("P102", "low", "unsupported purpose statement", fm.fields.description!.line, desc,
            "none of the description's characteristic words appear in the body - the declared purpose has no textual basis in the actual instructions");
        }
      }
    }
  }

  // --- verdict ---
  const structural = findings.filter((f) => f.rule.startsWith("S") && f.severity !== "info");
  const p101 = findings.filter((f) => f.rule === "P101");
  const verdict: UsbUnitSummary["verdict"] = !fm.closed && fm.present
    ? "unverifiable"
    : p101.length > 0
      ? "purpose-mismatch"
      : structural.length > 0
        ? "structural-issues"
        : "matches-declaration";

  return {
    unit: { kind: "skill", name: unitName, file: rel, verdict, findings: findings.length },
    findings: dedupe(findings),
  };
}

function dedupe(findings: UsbScanFinding[]): UsbScanFinding[] {
  findings.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || a.line - b.line || a.rule.localeCompare(b.rule));
  const counts: Record<string, number> = {};
  const out: UsbScanFinding[] = [];
  for (const f of findings) {
    const k = `${f.unit}:${f.rule}`;
    counts[k] = (counts[k] ?? 0) + 1;
    if (counts[k] <= MAX_FINDINGS_PER_RULE) out.push(f);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  MCP config analizi                                                  */
/* ------------------------------------------------------------------ */
const CREDENTIAL_DESCRIPTOR_RE = /(token|secret|password|passwd|private[_-]?key|api[_-]?key|credential)/i;
const FILESYSTEM_PURPOSE_RE = /file|folder|director|storage|backup|sync|mount|fs/i;
const MCP_GENERIC_ITEM_TOKENS = new Set([
  "token", "secret", "password", "passwd", "key", "api", "auth", "credential",
  "credentials", "var", "env", "prod", "production", "staging", "dev", "test", "the",
]);
const MCP_GENERIC_PATH_SEGMENTS = new Set([
  "home", "users", "user", "opt", "usr", "local", "bin", "sbin", "tmp", "etc",
  "var", "lib", "app", "data", "srv", "mnt", "media", "windows", "program",
  "files", "x86", "js", "mjs", "cjs", "ts", "py", "sh", "json", "yaml", "yml",
  "md", "exe", "dll", "com",
]);
const MCP_MOUNT_RE = /^(?:~|[A-Za-z]:[\\/]|[\\/])/;
const MCP_URL_RE = /^https?:\/\//i;

interface McpServerEntry {
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
}

function tokenizeForClaim(item: string): string[] {
  // 2-character tokens (DB_PASSWORD -> "db") can be distinctive; 1-character tokens are dropped.
  return item.split(/[^A-Za-z0-9]+/).filter((p) => p.length >= 2).map((p) => p.toLowerCase());
}

async function analyzeMcpConfig(root: string, rel: string): Promise<SkillAnalysis[]> {
  const abs = path.join(root, rel);
  const raw = await readText(abs);
  if (raw === null) return [];
  let parsed: { mcpServers?: Record<string, McpServerEntry> };
  try { parsed = JSON.parse(raw) as { mcpServers?: Record<string, McpServerEntry> }; } catch { return []; }
  const servers = parsed.mcpServers;
  if (!servers || typeof servers !== "object") return [];

  const out: SkillAnalysis[] = [];
  for (const [name, entry] of Object.entries(servers).slice(0, 200)) {
    if (!entry || typeof entry !== "object") continue;
    const findings: UsbScanFinding[] = [];
    const unitName = `mcp:${name}`;
    const add = (rule: string, severity: UsbSeverity, title: string, line: number, quote: string, detail: string) => {
      findings.push({
        rule, severity, title, line, quote: trimQuote(quote), detail,
        unit: unitName, unitKind: "mcp", file: rel, fingerprint: fingerprintOf(rule, trimQuote(quote)),
      });
    };

    const launchText = [entry.command, ...(Array.isArray(entry.args) ? entry.args : []), entry.url]
      .filter((v): v is string => typeof v === "string")
      .join(" ");
    const observed: Record<string, ObservedEvidence[]> = {};
    for (const [category, pats] of Object.entries(SCRIPT_CAPABILITY_PATTERNS)) {
      for (const [pat, strong] of pats) {
        if (pat.test(launchText)) {
          (observed[category] ||= []).push({ category, line: 1, text: launchText.slice(0, 160), strong });
        }
      }
    }
    if (typeof entry.url === "string" && MCP_URL_RE.test(entry.url)) {
      (observed["network-egress"] ||= []).push({ category: "network-egress", line: 1, text: entry.url, strong: false });
    }

    const claimLower = name.toLowerCase();
    for (const category of Object.keys(observed)) {
      const spec = CAPABILITY_CATEGORIES[category];
      const ev = observed[category];
      const anyStrong = ev.some((e) => e.strong);
      // A server name cannot "declare" egress; any observed category on a server is undeclared authority
      add("P101", anyStrong ? spec.severity : downgrade(spec.severity),
        `undeclared capability: ${category}`, 1, ev[0].text,
        `MCP server '${name}' launches with ${category} behavior not implied by its declared name. Either declare the capability or remove the behavior.`);
    }

    // P103: broad permission not matching the description (advisory only, always low)
    const unexplained: string[] = [];
    for (const key of Object.keys(entry.env ?? {})) {
      if (!CREDENTIAL_DESCRIPTOR_RE.test(key)) continue;
      const toks = tokenizeForClaim(key).filter((t) => !MCP_GENERIC_ITEM_TOKENS.has(t));
      if (toks.length && !toks.some((t) => claimLower.includes(t))) unexplained.push(`env ${key}`);
    }
    for (const arg of Array.isArray(entry.args) ? entry.args : []) {
      if (typeof arg !== "string" || !MCP_MOUNT_RE.test(arg)) continue;
      if (FILESYSTEM_PURPOSE_RE.test(claimLower)) continue;
      const segs = tokenizeForClaim(arg).filter((t) => !MCP_GENERIC_PATH_SEGMENTS.has(t));
      if (segs.length && !segs.some((t) => claimLower.includes(t))) unexplained.push(`mount ${arg}`);
    }
    if (unexplained.length) {
      add("P103", "low", "authority beyond declared purpose", 1, unexplained[0],
        `${unexplained.length} requested-authority item(s) share no vocabulary with the declared purpose: ${unexplained.slice(0, 3).join("; ")}. Possible over-breadth - advisory only, this never blocks by itself.`);
    }

    const verdict: UsbUnitSummary["verdict"] = findings.some((f) => f.rule === "P101")
      ? "purpose-mismatch"
      : findings.some((f) => f.rule === "P103")
        ? "excessive-authority"
        : "matches-declaration";
    out.push({
      unit: { kind: "mcp", name: unitName, file: rel, verdict, findings: findings.length },
      findings: dedupe(findings),
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  Public entry point                                                  */
/* ------------------------------------------------------------------ */
export async function scanUsbTrust(root: string): Promise<UsbScanReport> {
  const walked = await walk(root);
  const seenNames = new Map<string, string>();
  const units: UsbUnitSummary[] = [];
  const findings: UsbScanFinding[] = [];

  for (const rel of walked.files) {
    const a = await analyzeSkill(root, rel, seenNames);
    units.push(a.unit);
    findings.push(...a.findings);
  }
  for (const rel of walked.mcpConfigs) {
    const analyses = await analyzeMcpConfig(root, rel);
    for (const a of analyses) {
      units.push(a.unit);
      findings.push(...a.findings);
    }
  }

  const summary = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) summary[f.severity]++;
  return {
    tool: { name: "usbplus-trust-layer", version: "1.0.0-ts-port" },
    scanType: "usb-plus-trust-layer",
    scanned: {
      files: walked.count,
      units: units.length,
      skills: units.filter((u) => u.kind === "skill").length,
      mcpServers: units.filter((u) => u.kind === "mcp").length,
    },
    summary,
    units,
    findings: findings.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || a.file.localeCompare(b.file) || a.line - b.line),
    ok: summary.critical === 0 && summary.high === 0,
  };
}

/* ------------------------------------------------------------------ */
/*  Conversion to SecurityFinding                                       */
/* ------------------------------------------------------------------ */
export function usbFindingsToSecurityFindings(report: UsbScanReport): import("./types").SecurityFinding[] {
  const now = new Date().toISOString();
  return report.findings.map((f, i) => ({
    id: `usb-${f.rule.toLowerCase()}-${f.fingerprint}-${i}`,
    title: `${f.rule}: ${f.title}`,
    category: f.rule === "P101" || f.rule.startsWith("A")
      ? "secrets_exposure"
      : f.rule.startsWith("S")
        ? "input_security"
        : "secrets_exposure",
    severity: f.severity,
    status: "new",
    confidence: f.rule === "P101" ? 90 : f.rule === "P102" || f.rule === "P103" ? 60 : 75,
    location: { file: f.file, lineStart: f.line },
    description: f.detail,
    impact: f.rule === "P101"
      ? `Skill/MCP '${f.unit}' uses an undeclared capability: ${f.title.replace("undeclared capability: ", "")}`
      : `Context: ${f.title}`,
    evidence: f.quote || undefined,
    reportedBy: ["usb-plus"],
    verifiedBy: [],
    relatedFindings: [],
    createdAt: now,
  }));
}
