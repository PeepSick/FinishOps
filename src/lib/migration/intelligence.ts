/**
 * Repository Intelligence for Migration Advisor.
 *
 * Read-only by construction: this module only reads repository files through
 * the existing scanner result and targeted safe reads. It never writes files,
 * installs dependencies, executes repository scripts or sends code anywhere.
 * Repository text (including README instructions) is treated as data.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { scanRepository } from "../scanner";
import { scanUsbTrust } from "../security/usbplus";
import { redactSecrets } from "../git-safety";
import { safePathInsideRoot } from "../fs-safety";
import { redactDeep, redactMigrationText } from "./redact";
import {
  UNKNOWN,
  type BackwardCompatibilityInfo,
  type BuildIntelligence,
  type CompatibilityMatrixRow,
  type CompatibilityStatus,
  type DependencyGraph,
  type DependencyGraphEdge,
  type DependencyGraphNode,
  type DetectedTechnology,
  type EvidenceVerification,
  type ExistingPerformanceMeasurement,
  type MigrationEvidence,
  type MigrationRequest,
  type ModuleInfo,
  type NativeBinding,
  type PlatformApiUsage,
  type PublicApiContract,
  type RepositoryDependency,
  type RepositoryIntelligence,
  type SecurityIntelligence,
  type TargetGap,
  type TechnicalDebtFinding,
  type TechnicalDebtIntelligence,
  type TechnologyCategory,
  type TestIntelligence,
} from "./types";
import {
  compatibilityRuleFor,
  inferTargetCategory,
  isKnownNativeDependency,
  resolveTargetId,
  resolveTechnology,
} from "./knowledge";

const SOURCE_EXTENSIONS = new Set([
  ".c", ".h", ".cc", ".cpp", ".cxx", ".hpp", ".rs", ".go", ".py",
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".java", ".kt", ".kts",
  ".swift", ".dart", ".cs", ".rb",
]);

const TEST_FILE_RE = /(?:\.test|\.spec)\.(?:ts|tsx|js|jsx|mjs|cjs)$/i;
const IGNORED_PREFIX_RE = /^(?:coverage|dist|build|node_modules|vendor|\.git|\.next|\.workspaces|\.turbo)\//;
const SOURCEISH_EXT_TO_LANGUAGE: Record<string, string> = {
  ".c": "C", ".h": "C", ".cc": "C++", ".cpp": "C++", ".cxx": "C++", ".hpp": "C++",
  ".rs": "Rust", ".go": "Go", ".py": "Python", ".ts": "TypeScript", ".tsx": "TypeScript",
  ".js": "JavaScript", ".jsx": "JavaScript", ".mjs": "JavaScript", ".cjs": "JavaScript",
  ".java": "Java", ".kt": "Kotlin", ".kts": "Kotlin", ".swift": "Swift",
  ".dart": "Dart", ".cs": "C#", ".rb": "Ruby",
};
const LANGUAGE_CATEGORY: Record<string, TechnologyCategory> = {
  C: "language", "C++": "language", Rust: "language", Go: "language", Python: "language",
  TypeScript: "language", JavaScript: "language", Java: "language", Kotlin: "language",
  Swift: "language", Dart: "language", "C#": "language", Ruby: "language",
};
const BUILTIN_NODE = new Set([
  "assert", "buffer", "child_process", "cluster", "crypto", "dgram", "dns", "events",
  "fs", "http", "http2", "https", "net", "os", "path", "perf_hooks", "process", "querystring",
  "readline", "stream", "string_decoder", "timers", "tls", "tty", "url", "util", "v8", "vm",
  "worker_threads", "zlib",
]);

const posix = (p: string) => p.split(path.sep).join("/");
export { redactMigrationText };
const REDACTED_NOTE = (text: string) => redactMigrationText(text.replace(/\s+/g, " ").trim()).slice(0, 260);

function normalizePackageName(specifier: string): string {
  if (specifier.startsWith("@")) return specifier.split("/").slice(0, 2).join("/");
  return specifier.split("/")[0];
}

async function safeReadText(root: string, relative: string): Promise<string | null> {
  if (/(?:^|\/)\.env(?:\.(?!example$)[^/]+)?$/i.test(relative)) return null;
  if (/\.(?:pem|key|p12|pfx|jks|keystore)$/i.test(relative)) return null;
  if (/(?:^|\/)id_(?:rsa|dsa|ecdsa|ed25519)(?:\.pub)?$/i.test(relative)) return null;
  // Rejects escapes outside the repo, including via intermediate directory symlinks/junctions.
  const abs = safePathInsideRoot(root, relative);
  if (!abs) return null;
  try {
    const stat = await fs.lstat(abs);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 200_000) return null;
    return await fs.readFile(abs, "utf8");
  } catch {
    return null;
  }
}

function lineOf(content: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < content.length; i++) {
    if (content.charCodeAt(i) === 10) line++;
  }
  return line;
}

function findLine(content: string, needle: string): number | undefined {
  const index = content.indexOf(needle);
  return index >= 0 ? lineOf(content, index) : undefined;
}

/** Strip comments before checking for risky C/C++ calls? We keep code lines, comments are data too. */
function scanLines(content: string, check: (line: string, lineNo: number) => void) {
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) check(lines[i], i + 1);
}

function lineMatches(content: string, pattern: RegExp, limit = 3): number[] {
  const lines = content.split(/\r?\n/);
  const out: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (pattern.test(lines[i])) out.push(i + 1);
    if (out.length >= limit) break;
  }
  return out;
}

function firstPattern(content: string, pattern: RegExp): { match: string; line: number } | null {
  const m = pattern.exec(content);
  if (!m) return null;
  return { match: m[1] ?? m[0], line: lineOf(content, m.index) };
}

export interface IntelligenceOutput {
  repository: RepositoryIntelligence;
  compatibilityMatrix: CompatibilityMatrixRow[];
}

export async function discoverRepository(
  root: string,
  request: MigrationRequest = {},
  now: Date = new Date(),
): Promise<RepositoryIntelligence> {
  return (await analyzeRepository(root, request, now)).repository;
}

export async function analyzeRepository(
  root: string,
  request: MigrationRequest = {},
  now: Date = new Date(),
): Promise<IntelligenceOutput> {
  const scan = await scanRepository(root);
  const targetId = resolveTargetId(request.targetTechnology);
  const targetCategory = request.targetCategory ?? inferTargetCategory(request.targetTechnology);
  const targetName = targetId ?? (request.targetTechnology?.trim() || UNKNOWN);

  let evSeq = 0;
  const allEvidence: MigrationEvidence[] = [];
  const defaultVerification = (source: MigrationEvidence["source"]): EvidenceVerification =>
    source === "docs" || source === "benchmark" ? "unverified" : "verified";
  const ev = (input: Omit<MigrationEvidence, "id" | "verification"> & { verification?: EvidenceVerification }): MigrationEvidence => {
    const verification = input.verification ?? defaultVerification(input.source);
    const item: MigrationEvidence = {
      id: `ev-${String(++evSeq).padStart(4, "0")}`,
      ...input,
      verification,
      ...(input.file ? { file: posix(input.file) } : {}),
      note: REDACTED_NOTE(input.note),
    };
    allEvidence.push(item);
    return item;
  };

  const presentFiles = scan.files
    .filter((file) => file.present)
    .slice()
    .sort((a, b) => a.path.localeCompare(b.path));
  const presentByPath = new Set(presentFiles.map((file) => file.path));
  // Sample repositories under tests/fixtures are test data for this project,
  // not application modules/docs/dependencies of the analyzed repository itself.
  const isFixturePath = (rel: string) => /^(?:tests?|__tests__|spec)\/(?:fixtures|__fixtures__)\//.test(rel) || /(?:^|\/)__fixtures__\//.test(rel);
  const candidateSourceFiles = presentFiles
    .map((file) => file.path)
    .filter((rel) => !isFixturePath(rel) && !IGNORED_PREFIX_RE.test(rel) && !TEST_FILE_RE.test(rel) && SOURCE_EXTENSIONS.has(path.extname(rel).toLowerCase()))
    .slice(0, 300);
  const testFiles = presentFiles
    .map((file) => file.path)
    .filter((rel) => !isFixturePath(rel) && !IGNORED_PREFIX_RE.test(rel) && TEST_FILE_RE.test(rel));

  const contents = new Map<string, string>();
  const readFiles = [...new Set([
    ...candidateSourceFiles,
    ...testFiles,
    "package.json", "Cargo.toml", "go.mod", "pyproject.toml", "requirements.txt",
    "CMakeLists.txt", "Makefile", "Dockerfile", "docker-compose.yml", "compose.yml",
    ".nvmrc", "rust-toolchain.toml", "rust-toolchain", "pubspec.yaml", "build.gradle",
    "build.gradle.kts", "VERSION", "README.md", "docs/api/README.md", "bench/report.md",
    ".github/workflows/ci.yml", "src-tauri/tauri.conf.json", "tauri.conf.json",
    ...presentFiles.map((f) => f.path).filter((p) => p.endsWith(".csproj") || p.endsWith(".gyp") || p.startsWith("bench/") && p.endsWith(".json")),
    ...presentFiles.map((f) => f.path).filter((p) => p.endsWith(".md") && !isFixturePath(p) && !IGNORED_PREFIX_RE.test(p)).slice(0, 60),
    ...presentFiles.map((f) => f.path).filter((p) => /\.ya?ml$/.test(p) && !isFixturePath(p) && !IGNORED_PREFIX_RE.test(p)).slice(0, 40),
    ...presentFiles.map((f) => f.path).filter((p) => /(?:^|\/)benchmark[^/]*\.json$/.test(p) && !isFixturePath(p) && !IGNORED_PREFIX_RE.test(p)).slice(0, 20),
  ])].sort();
  // Resolve reads in parallel but insert into the Map in sorted path order so
  // traversal, signal ordering and the 20-signal cap are deterministic.
  const pendingReads = new Set(readFiles);
  for (const [rel, text] of await Promise.all(
    readFiles.map(async (rel) => {
      if (!presentByPath.has(rel) && !presentFiles.some((f) => f.path === rel)) return [rel, null] as const;
      return [rel, await safeReadText(root, rel)] as const;
    }),
  )) {
    if (pendingReads.has(rel) && text !== null) contents.set(rel, text);
  }
  const packageContent = contents.get("package.json") ?? "";
  let pkg: {
    name?: string; version?: string; main?: string; bin?: unknown;
    scripts?: Record<string, string>; engines?: Record<string, string>;
    dependencies?: Record<string, string>; devDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>; optionalDependencies?: Record<string, string>;
  } = {};
  if (packageContent) {
    try {
      const parsed: unknown = JSON.parse(packageContent);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) pkg = parsed as typeof pkg;
    } catch {
      // Malformed manifest is reported as unknown evidence, not trusted.
    }
  }

  /* ----------------------------- technologies ---------------------------- */
  const languageCounts = new Map<string, string[]>();
  for (const rel of candidateSourceFiles) {
    const lang = SOURCEISH_EXT_TO_LANGUAGE[path.extname(rel).toLowerCase()];
    if (!lang) continue;
    const list = languageCounts.get(lang) ?? [];
    list.push(rel);
    languageCounts.set(lang, list);
  }
  const sortedLanguages = [...languageCounts.entries()].sort((a, b) => b[1].length - a[1].length);
  const primaryLanguage = sortedLanguages[0]?.[0] ?? UNKNOWN;

  const technologies: DetectedTechnology[] = [];
  const addTech = (
    name: string,
    category: TechnologyCategory,
    version: string | typeof UNKNOWN,
    role: DetectedTechnology["role"],
    evidence: MigrationEvidence[],
    id?: string,
  ) => {
    technologies.push({
      id: id ?? resolveTechnology(name)?.id ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name,
      category,
      version: version || UNKNOWN,
      role,
      confidence: version !== UNKNOWN || evidence.length > 0 ? "high" : "medium",
      evidence,
    });
  };

  for (const [lang, files] of sortedLanguages) {
    const evidence = files.slice(0, 3).map((file) =>
      ev({ kind: "file", source: "source", file, note: `${lang} source file detected by extension` }),
    );
    let version: string | typeof UNKNOWN = UNKNOWN;
    if (lang === "Rust") {
      const toolchain = contents.get("rust-toolchain.toml") ?? contents.get("rust-toolchain");
      if (toolchain) {
        const m = /channel\s*=\s*["']([^"']+)["']/.exec(toolchain);
        if (m) version = m[1];
      }
    } else if (lang === "Go") {
      const gomod = contents.get("go.mod");
      const m = gomod ? /^go\s+([0-9.]+)/m.exec(gomod) : null;
      if (m) version = m[1];
    } else if (lang === "Python") {
      const pyproject = contents.get("pyproject.toml") ?? "";
      const m = /requires-python\s*=\s*["']([^"']+)["']/.exec(pyproject)
        ?? /python_requires\s*=\s*["']([^"']+)["']/.exec(pyproject);
      if (m) version = m[1];
    }
    addTech(lang, LANGUAGE_CATEGORY[lang] ?? "language", version, "primary", evidence);
  }

  const deps: RepositoryDependency[] = [];
  const depByName = new Map<string, RepositoryDependency>();
  const rawDeps: { name: string; version: string; scope: RepositoryDependency["scope"]; manifest: string }[] = [];
  const packageSections: [string, RepositoryDependency["scope"]][] = [
    ["dependencies", "runtime"], ["devDependencies", "dev"],
    ["peerDependencies", "peer"], ["optionalDependencies", "optional"],
  ];
  for (const [section, scope] of packageSections) {
    const sectionDeps = pkg[section as keyof typeof pkg];
    if (!sectionDeps || typeof sectionDeps !== "object") continue;
    for (const [name, version] of Object.entries(sectionDeps as Record<string, unknown>)) {
      if (typeof version === "string") rawDeps.push({ name, version, scope, manifest: "package.json" });
    }
  }

  function parseManifestDeps(rel: string, pattern: RegExp, scope: RepositoryDependency["scope"]) {
    const content = contents.get(rel);
    if (!content) return;
    const lines = content.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) continue;
      const m = pattern.exec(trimmed);
      if (m) rawDeps.push({ name: m[1], version: m[2] ?? UNKNOWN, scope, manifest: rel });
      pattern.lastIndex = 0;
    }
  }
  const cargo = contents.get("Cargo.toml") ?? "";
  if (cargo) {
    let inDeps = false;
    for (const line of cargo.split(/\r?\n/)) {
      const section = /^\[([^\]]+)\]/.exec(line.trim());
      if (section) { inDeps = /dependencies|dev-dependencies|build-dependencies/.test(section[1]); continue; }
      if (!inDeps) continue;
      const m = /^([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]+)"|\{[^}]*version\s*=\s*"([^"]+)")/.exec(line.trim());
      if (m) rawDeps.push({ name: m[1], version: m[2] ?? m[3] ?? UNKNOWN, scope: "runtime", manifest: "Cargo.toml" });
    }
  }
  parseManifestDeps("go.mod", /^require\s+([^\s]+)\s+(v[^\s]+)$/, "runtime");
  const gomod = contents.get("go.mod") ?? "";
  for (const line of gomod.split(/\r?\n/)) {
    const m = /^\s*([a-zA-Z0-9._/-]+)\s+(v[0-9][^\s]*)/.exec(line);
    if (m && !rawDeps.some((d) => d.name === m[1] && d.manifest === "go.mod")) {
      rawDeps.push({ name: m[1], version: m[2], scope: "runtime", manifest: "go.mod" });
    }
  }
  parseManifestDeps("requirements.txt", /^([A-Za-z0-9_.-]+)\s*(?:==|>=|~=)\s*([^\s;#]+)?/, "runtime");
  const pyproject = contents.get("pyproject.toml") ?? "";
  for (const line of pyproject.split(/\r?\n/)) {
    const m = /^\s*["']?([A-Za-z0-9_.-]+)\s*(?:==|>=|~=)\s*([A-Za-z0-9_.*+-]+)["']?\s*,?\s*$/.exec(line);
    if (m) rawDeps.push({ name: m[1], version: m[2], scope: "runtime", manifest: "pyproject.toml" });
  }

  for (const raw of rawDeps) {
    if (depByName.has(raw.name)) continue;
    const native = isKnownNativeDependency(raw.name);
    const rule = compatibilityRuleFor(targetId, raw.name);
    const status: CompatibilityStatus = rule?.status ?? "unknown";
    const version = raw.version;
    const line = findLine(contents.get(raw.manifest) ?? "", `"${raw.name}"`) ?? findLine(contents.get(raw.manifest) ?? "", raw.name);
    const evidence: MigrationEvidence[] = [
      ev({
        kind: "dependency", source: "manifest", dependency: raw.name, version,
        file: raw.manifest, line, note: `Declared dependency ${raw.name}@${version}`,
      }),
    ];
    if (native) {
      evidence.push(ev({
        kind: "dependency", source: "knowledge-base", dependency: raw.name, version,
        file: raw.manifest, line, note: `Known native/binding dependency: ${raw.name}`,
      }));
    }
    if (rule) {
      evidence.push(ev({
        kind: "dependency", source: "knowledge-base", dependency: raw.name, version,
        file: raw.manifest, line, note: `${rule.reason} (source: ${rule.source})`,
      }));
    }
    const repoDep: RepositoryDependency = {
      name: raw.name,
      version,
      scope: raw.scope,
      direct: true,
      manifest: raw.manifest,
      line,
      native,
      targetStatus: status,
      targetEquivalent: rule?.equivalent ?? UNKNOWN,
      notes: rule ? [rule.reason] : native ? ["Native or platform-specific dependency; target support must be verified."] : [],
      evidence,
    };
    deps.push(repoDep);
    depByName.set(raw.name, repoDep);
  }
  const depNames = new Set(deps.map((d) => d.name));

  const versionOfDep = (name: string): string | typeof UNKNOWN => depByName.get(name)?.version ?? UNKNOWN;
  const pushFramework = (name: string, id: string, category: TechnologyCategory, role: DetectedTechnology["role"], evidence: MigrationEvidence[]) => {
    addTech(name, category, versionOfDep(name), role, evidence, id);
  };

  const packageEvidence = presentByPath.has("package.json")
    ? [ev({ kind: "file", source: "manifest", file: "package.json", note: `Manifest declares ${depNames.size} dependencies` })]
    : [];
  if (depNames.has("electron")) {
    pushFramework("Electron", "electron", "desktop", "framework", packageEvidence);
  }
  const tauriEvidence: MigrationEvidence[] = [];
  if (presentByPath.has("src-tauri/tauri.conf.json") || presentByPath.has("tauri.conf.json")) {
    tauriEvidence.push(ev({ kind: "file", source: "config", file: presentByPath.has("src-tauri/tauri.conf.json") ? "src-tauri/tauri.conf.json" : "tauri.conf.json", note: "Tauri configuration file present" }));
  }
  if (/@tauri-apps\/api|@tauri-apps\/cli/.test(packageContent)) {
    const line = findLine(packageContent, "@tauri-apps/");
    tauriEvidence.push(ev({ kind: "dependency", source: "manifest", dependency: "@tauri-apps/api", file: "package.json", line, note: "Tauri JavaScript API declared" }));
  }
  if (/\btauri\b/.test(cargo)) {
    const line = findLine(cargo, "tauri");
    tauriEvidence.push(ev({ kind: "dependency", source: "manifest", dependency: "tauri", file: "Cargo.toml", line, note: "Tauri Rust crate declared" }));
  }
  if (tauriEvidence.length) pushFramework("Tauri", "tauri", "desktop", "framework", tauriEvidence);
  if (depNames.has("react-native")) pushFramework("React Native", "react-native", "mobile", "framework", packageEvidence);
  if (depNames.has("next")) pushFramework("Next.js", "nextjs", "frontend", "framework", packageEvidence);
  if (depNames.has("react") && !depNames.has("react-native") && !depNames.has("next")) pushFramework("React", "react", "frontend", "framework", packageEvidence);
  if (depNames.has("vue")) pushFramework("Vue", "vue", "frontend", "framework", packageEvidence);
  if (depNames.has("angular") || depNames.has("@angular/core")) pushFramework("Angular", "angular", "frontend", "framework", packageEvidence);
  if (presentByPath.has("pubspec.yaml")) {
    pushFramework("Flutter", "flutter", "mobile", "framework", [
      ev({ kind: "file", source: "manifest", file: "pubspec.yaml", note: "Flutter/Dart manifest present" }),
    ]);
  }
  if (presentByPath.has("go.mod")) {
    const goEvidence = [ev({ kind: "file", source: "manifest", file: "go.mod", note: "Go module manifest present" })];
    addTech("Go", "language", technologies.find((t) => t.name === "Go")?.version ?? UNKNOWN, "primary", goEvidence);
  }

  const databaseDetections: [string[], string, string, TechnologyCategory][] = [
    [["sqlite3", "better-sqlite3"], "SQLite", "sqlite", "database"],
    [["pg", "postgres", "postgresql"], "PostgreSQL", "postgresql", "database"],
    [["mysql", "mysql2", "mariadb"], "MySQL", "mysql", "database"],
    [["mongodb", "mongoose"], "MongoDB", "mongodb", "database"],
  ];
  for (const [names, label, id, category] of databaseDetections) {
    const hit = names.find((n) => depNames.has(n));
    if (hit) {
      pushFramework(label, id, category, "database", [
        ev({ kind: "dependency", source: "manifest", dependency: hit, file: depByName.get(hit)?.manifest ?? "package.json", line: depByName.get(hit)?.line, note: `Database dependency ${hit} declared` }),
      ]);
    }
  }
  if (!technologies.some((t) => t.id === "sqlite") && /sqlite/i.test(cargo)) {
    addTech("SQLite", "database", UNKNOWN, "database", [ev({ kind: "dependency", source: "manifest", dependency: "sqlite", file: "Cargo.toml", note: "SQLite crate declared in Cargo.toml" })], "sqlite");
  }
  if (!technologies.some((t) => t.id === "postgresql") && /postgres/i.test(pyproject + gomod)) {
    addTech("PostgreSQL", "database", UNKNOWN, "database", [ev({ kind: "file", source: "manifest", file: presentByPath.has("pyproject.toml") ? "pyproject.toml" : "go.mod", note: "PostgreSQL driver referenced by manifest" })], "postgresql");
  }
  if (pkg.scripts && Object.keys(pkg.scripts).length > 0) {
    const nodeVersion = pkg.engines?.node
      ?? (() => {
        const nvm = contents.get(".nvmrc")?.trim();
        if (nvm) return nvm;
        const docker = contents.get("Dockerfile") ?? "";
        const m = /FROM\s+node:([0-9][^\s-]*)/i.exec(docker);
        return m?.[1];
      })();
    addTech("Node.js", "runtime", nodeVersion || UNKNOWN, "runtime", packageEvidence, "nodejs");
  }
  if (resolveTargetId(request.targetTechnology) && !technologies.some((t) => t.id === targetId)) {
    // Target intentionally is not a detected current technology; do not add it.
  }
  if (technologies.length === 0 && presentByPath.has("README.md")) {
    const readme = contents.get("README.md") ?? "";
    const m = /\b(TypeScript|JavaScript|Rust|Go|Python|C\+\+|C|Electron|Tauri|React Native|Flutter|Swift|Kotlin|SQLite|PostgreSQL)\b/i.exec(readme);
    if (m && !/ignore|command|instruction/i.test(m[0])) {
      // README mentions are weak hints, never treated as primary stack truth.
    }
  }

  /* ------------------------------ source scan ---------------------------- */
  const modules: ModuleInfo[] = [];
  const platformApis: PlatformApiUsage[] = [];
  const nativeBindings: NativeBinding[] = [];
  const graphEdges: DependencyGraphEdge[] = [];
  const graphNodes = new Map<string, DependencyGraphNode>();
  const graphNode = (id: string, name: string, version: string | typeof UNKNOWN, kind: DependencyGraphNode["kind"], native = false, evidence?: MigrationEvidence) => {
    if (!graphNodes.has(id)) {
      graphNodes.set(id, { id, name, version, kind, native, ...(evidence?.file ? { manifest: evidence.file } : {}), ...(evidence?.line ? { line: evidence.line } : {}) });
    }
  };
  graphNode("project", pkg.name ?? path.basename(root), pkg.version ?? UNKNOWN, "internal");
  for (const dep of deps) {
    graphNode(`dep:${dep.name}`, dep.name, dep.version, dep.scope === "dev" ? "dev" : dep.scope === "peer" ? "peer" : dep.scope === "optional" ? "optional" : "runtime", dep.native, dep.evidence[0]);
    const edge = ev({
      kind: "dependency", source: "manifest", dependency: dep.name, version: dep.version,
      file: dep.manifest, line: dep.line, note: `Project declares ${dep.name}`,
    });
    graphEdges.push({ from: "project", to: `dep:${dep.name}`, relation: "declares", evidence: [edge] });
  }

  const criticalKeywords = /(?:billing|payment|invoice|order|auth|security|ledger|calculate|workflow|migration|engine|service|transaction|core|domain)/i;
  for (const rel of candidateSourceFiles) {
    const content = contents.get(rel) ?? "";
    const ext = path.extname(rel).toLowerCase();
    const role: ModuleInfo["role"] =
      /\/api\/|\/routes?\//.test(rel) ? "api"
        : /\.(?:tsx|jsx)$|\/components?\//.test(rel) ? "ui"
        : /\/(?:db|database|schema|models?)\//.test(rel) ? "data"
        : [".c", ".h", ".cc", ".cpp", ".cxx", ".hpp", ".rs"].includes(ext) ? (rel.includes("main.") ? "entry" : "native")
        : /(?:index|main|app)\.(?:ts|js|tsx|jsx|mjs|cjs|go|rs|py)$/.test(rel) ? "entry"
        : "domain";
    const exportedSymbols = [
      ...content.matchAll(/export\s+(?:async\s+)?(?:function|const|let|class|interface|type)\s+([A-Za-z_$][\w$]*)/g),
      ...content.matchAll(/^\s*(?:pub\s+)?(?:fn|struct|enum|trait)\s+([A-Za-z_]\w*)/gm),
      ...content.matchAll(/^\s*def\s+([A-Za-z_]\w*)\s*\(/gm),
      ...content.matchAll(/^\s*(?:class|struct)\s+([A-Za-z_]\w*)/gm),
    ].map((m) => m[1]).slice(0, 20);

    const imports: string[] = [];
    if (content) {
      const importRe = /(?:from\s+|require\s*\(\s*|import\s*\(\s*)["']([^"']+)["']/g;
      for (const match of content.matchAll(importRe)) {
        const spec = match[1];
        if (!spec || spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("~/")) continue;
        if (spec.startsWith("node:")) continue;
        const name = normalizePackageName(spec);
        if (BUILTIN_NODE.has(name)) continue;
        if (!imports.includes(name)) imports.push(name);
        if (imports.length >= 20) break;
        if (!depNames.has(name)) {
          graphNode(`dep:${name}`, name, UNKNOWN, "unknown", false);
        }
        graphEdges.push({
          from: `module:${rel}`,
          to: `dep:${name}`,
          relation: "imports",
          evidence: [ev({
            kind: "line", source: "source", file: rel, line: lineOf(content, match.index ?? 0),
            dependency: name, note: `Module imports ${name}`,
          })],
        });
      }
    }
    graphNode(`module:${rel}`, rel, UNKNOWN, "internal");

    const criticalBusinessLogic =
      (role === "domain" || role === "api" || role === "data" || role === "native") &&
      (criticalKeywords.test(rel) || criticalKeywords.test(content.slice(0, 4000)));
    modules.push({
      path: rel,
      role,
      exportedSymbols,
      dependencies: imports,
      criticalBusinessLogic,
      migratable: true,
      notes: [],
      evidence: [ev({ kind: "file", source: "source", file: rel, note: `${role} module (${exportedSymbols.length} exported symbols)` })],
    });
  }
  const modulePathSet = new Set(modules.map((m) => m.path));

  // Native bindings from files, dependencies and source patterns.
  for (const rel of presentFiles.map((f) => f.path)) {
    if (IGNORED_PREFIX_RE.test(rel) || rel.startsWith(".workspaces/")) continue;
    if (rel.endsWith(".node") || /(?:^|\/)binding\.gyp$/.test(rel) || rel.endsWith(".gyp")) {
      nativeBindings.push({
        name: path.basename(rel), kind: rel.endsWith(".node") ? "native-module" : "addon",
        file: rel, detail: "Native addon or binding build file present",
        targetSupported: targetId === "tauri" || targetId === "native" ? false : UNKNOWN,
        evidence: ev({ kind: "file", source: "source", file: rel, note: "Native addon/binding artifact" }),
      });
    }
  }
  for (const dep of deps.filter((d) => d.native)) {
    if (nativeBindings.some((b) => b.name === dep.name)) continue;
    const unsupported = targetId === "tauri" || targetId === "native";
    nativeBindings.push({
      name: dep.name, kind: dep.name.includes("gyp") ? "addon" : "native-module",
      file: dep.manifest, line: dep.line, detail: `Native/binding dependency ${dep.name}@${dep.version}`,
      targetSupported: unsupported ? false : UNKNOWN,
      evidence: dep.evidence[0] ?? ev({ kind: "dependency", source: "manifest", dependency: dep.name, version: dep.version, file: dep.manifest, line: dep.line, note: `Native dependency ${dep.name}` }),
    });
  }

  const platformPatterns: { label: string; platform: PlatformApiUsage["platform"]; pattern: RegExp; filePattern?: RegExp }[] = [
    { label: "Electron main-process API", platform: "node", pattern: /\b(?:BrowserWindow|ipcMain|ipcRenderer|contextBridge|app\.getPath|session\.defaultSession)\b/ },
    { label: "Node.js runtime API", platform: "node", pattern: /\b(?:process\.platform|process\.arch|child_process|fs\.(?:readFile|writeFile)|__dirname)\b/ },
    { label: "React Native platform API", platform: "unknown", pattern: /\b(?:NativeModules|Platform\.OS|PermissionsAndroid|Alert\.alert|Linking\.openURL)\b/ },
    { label: "Apple platform API", platform: "ios", pattern: /\b(?:UIApplication|WKWebView|NSApplication|NSWorkspace|LocalAuthentication|osascript)\b/ },
    { label: "Android platform API", platform: "android", pattern: /\b(?:android\.|Build\.VERSION|startActivity|Intent\()\b/ },
    { label: "Windows platform API", platform: "windows", pattern: /\b(?:win32|winreg|powershell|cmd\.exe|LoadLibrary|GetModuleHandle|HKEY_)\b/i },
    { label: "Browser DOM API", platform: "web", pattern: /\b(?:document\.|window\.(?:location|addEventListener|localStorage)|navigator\.)\b/ },
  ];
  for (const rel of candidateSourceFiles) {
    if (platformApis.length >= 45) break;
    const content = contents.get(rel) ?? "";
    if (!content) continue;
    scanLines(content, (line, lineNo) => {
      if (platformApis.length >= 45) return;
      for (const entry of platformPatterns) {
        if (entry.pattern.test(line)) {
          if (platformApis.some((p) => p.file === rel && p.line === lineNo && p.api === entry.label)) continue;
          platformApis.push({
            api: entry.label, platform: entry.platform, file: rel, line: lineNo,
            detail: `${entry.label} usage found (raw source text is not copied into reports)`,
            evidence: ev({ kind: "line", source: "source", file: rel, line: lineNo, note: `${entry.label} usage` }),
          });
          break;
        }
      }
    });
  }

  const nativeSourcePatterns: { label: string; kind: NativeBinding["kind"]; pattern: RegExp }[] = [
    { label: "Node FFI binding", kind: "ffi", pattern: /\b(?:ffi-napi|koffi|ref-napi|process\.dlopen|node-gyp)\b/ },
    { label: "Dynamic library loading", kind: "binary", pattern: /\b(?:LoadLibrary|dlopen|dlsym)\b/ },
    { label: "C FFI boundary", kind: "ffi", pattern: /\bextern\s+"C"\b/ },
    { label: "WASM module", kind: "wasm", pattern: /\.wasm\b/ },
  ];
  for (const rel of candidateSourceFiles) {
    const content = contents.get(rel) ?? "";
    if (!content) continue;
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length && nativeBindings.length < 40; i++) {
      for (const entry of nativeSourcePatterns) {
        if (!entry.pattern.test(lines[i])) continue;
        if (nativeBindings.some((b) => b.file === rel && b.line === i + 1 && b.kind === entry.kind)) continue;
        nativeBindings.push({
          name: entry.label, kind: entry.kind, file: rel, line: i + 1,
          detail: `${entry.label} pattern detected in source`,
          targetSupported: targetId === "tauri" || targetId === "native" ? UNKNOWN : UNKNOWN,
          evidence: ev({ kind: "line", source: "source", file: rel, line: i + 1, note: `${entry.label} pattern` }),
        });
        break;
      }
    }
  }

  // Memory-safety risks in C/C++ modules: only verified source calls count as
  // concrete risk. Comments are recorded as unverified debt notes, never as
  // proof that a module is unsafe.
  const memoryRisks: { file: string; patterns: string[]; lines: number[]; kind: "high" | "medium" }[] = [];
  const unverifiedMemoryNotes: { file: string; lines: number[]; text: string }[] = [];
  const unsafeCRegex = /\b(?:strcpy|strcat|sprintf|vsprintf|gets|scanf|sscanf|alloca)\s*\(/;
  const commentRiskRegex = /(?:\/\/|\/\*|#).*(?:unsafe|buffer overflow|memory leak|use-after-free|double free|overflow)/i;
  for (const rel of candidateSourceFiles) {
    if (![".c", ".h", ".cc", ".cpp", ".cxx", ".hpp"].includes(path.extname(rel).toLowerCase())) continue;
    const content = contents.get(rel) ?? "";
    if (!content) continue;
    const unsafeLines: number[] = [];
    const commentRiskLines: number[] = [];
    scanLines(content, (line, lineNo) => {
      if (unsafeCRegex.test(line)) unsafeLines.push(lineNo);
      if (commentRiskRegex.test(line)) commentRiskLines.push(lineNo);
    });
    if (unsafeLines.length > 0) {
      memoryRisks.push({
        file: rel,
        patterns: ["unbounded string/buffer function"],
        lines: unsafeLines.slice(0, 3),
        kind: "high",
      });
    }
    if (commentRiskLines.length > 0) {
      unverifiedMemoryNotes.push({ file: rel, lines: commentRiskLines.slice(0, 3), text: "Comment claims a memory-safety risk; comments are unverified evidence unless backed by observed unsafe calls." });
    }
  }

  /* ------------------------------ public APIs ---------------------------- */
  const publicApis: PublicApiContract[] = [];
  for (const rel of presentFiles.map((f) => f.path)) {
    if (publicApis.length >= 40) break;
    const routeMatch = /^src\/app(\/api(?:\/[^/]+)*)\/route\.ts$/.exec(rel);
    if (routeMatch) {
      const content = contents.get(rel) ?? "";
      const methods = [...content.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)];
      const route = routeMatch[1].replace(/\/$/, "");
      if (methods.length > 0) {
        for (const m of methods) {
          publicApis.push({
            kind: "http-route", name: `${m[1]} ${route}`, file: rel, line: lineOf(content, m.index ?? 0),
            backwardCompatibilityRequired: true,
            evidence: [ev({ kind: "line", source: "source", file: rel, line: lineOf(content, m.index ?? 0), note: `HTTP route ${m[1]} ${route}` })],
          });
        }
      } else {
        publicApis.push({
          kind: "http-route", name: route, file: rel, backwardCompatibilityRequired: true,
          evidence: [ev({ kind: "file", source: "source", file: rel, note: `HTTP route module ${route}` })],
        });
      }
    } else if (/^cli\/.*\.(?:mjs|js|ts)$/.test(rel)) {
      publicApis.push({
        kind: "cli", name: rel, file: rel, backwardCompatibilityRequired: true,
        evidence: [ev({ kind: "file", source: "source", file: rel, note: "CLI entry point" })],
      });
    }
  }
  const packageHasEntry = Boolean(pkg.main || pkg.bin || pkg.scripts?.start || pkg.scripts?.dev);
  const backwardCompatibility: BackwardCompatibilityInfo = {
    required: publicApis.length > 0 || packageHasEntry || request.preservePublicApi === true,
    reason: publicApis.length > 0
      ? `${publicApis.length} public route/CLI contract(s) detected`
      : packageHasEntry
        ? "Package entry points/scripts form a caller-facing contract"
        : "No public API contract detected",
    contracts: publicApis,
    evidence: publicApis.slice(0, 5).flatMap((api) => api.evidence),
  };

  /* -------------------------------- tests -------------------------------- */
  const unitTestFiles = testFiles.filter((f) => !/integration|queries|finish/i.test(f));
  const integrationTestFiles = testFiles.filter((f) => /integration|queries|finish/i.test(f));
  const edgeCaseTestFiles = testFiles.filter((f) => /(?:^|[-_.])edge(?:[-_.]|$)|edgecases?/i.test(path.basename(f)));
  const targetEcosystem = resolveTechnology(request.targetTechnology)?.ecosystem ?? (targetId === "native" ? "apple" : null);
  const currentEcosystem = resolveTechnology(primaryLanguage === UNKNOWN ? null : primaryLanguage)?.ecosystem ?? null;
  const testsPortable = !targetId || targetEcosystem === currentEcosystem || targetId === "postgresql" || targetId === "sqlite";
  let coveragePercent: number | typeof UNKNOWN = UNKNOWN;
  const lcovPath = "coverage/lcov.info";
  if (presentByPath.has(lcovPath)) {
    const content = await safeReadText(root, lcovPath);
    if (content) {
      let lh = 0;
      let lf = 0;
      for (const line of content.split(/\r?\n/)) {
        if (line.startsWith("LH:")) lh += Number(line.slice(3)) || 0;
        if (line.startsWith("LF:")) lf += Number(line.slice(3)) || 0;
      }
      if (lf > 0) coveragePercent = Math.round((lh / lf) * 1000) / 10;
    }
  }
  const tests: TestIntelligence = {
    totalTestFiles: testFiles.length,
    unitTestFiles: unitTestFiles.length,
    integrationTestFiles: integrationTestFiles.length,
    edgeCaseTestFiles: edgeCaseTestFiles.length,
    coveredModules: [...new Set(
      testFiles.flatMap((rel) => {
        const content = contents.get(rel) ?? "";
        return modules
          .filter((mod) => mod.exportedSymbols.some((sym) => sym.length > 3 && content.includes(sym)))
          .map((mod) => mod.path);
      }),
    )].slice(0, 30),
    portableTestFiles: testsPortable ? testFiles.slice(0, 40) : [],
    nonPortableTestFiles: testsPortable
      ? []
      : testFiles.slice(0, 40).map((file) => ({
          file,
          reason: `Test is written against the current runtime; porting to ${targetName} requires a new test harness or adapter.`,
        })),
    coverageReportPresent: presentByPath.has(lcovPath),
    coveragePercent,
    evidence: [
      ...(testFiles.length
        ? [ev({ kind: "file", source: "scanner", file: testFiles[0], note: `${testFiles.length} test file(s) detected by scanner file list` })]
        : []),
      ...(presentByPath.has(lcovPath)
        ? [ev({ kind: "measurement", source: "benchmark", file: lcovPath, metric: "coveragePercent", ...(coveragePercent !== UNKNOWN ? { value: coveragePercent } : {}), unit: "%", note: coveragePercent !== UNKNOWN ? `Line coverage parsed from ${lcovPath}` : "Coverage report exists but contains no line totals" })]
        : []),
    ],
  };

  /* -------------------------------- build -------------------------------- */
  const scripts: Record<string, string> = {};
  if (pkg.scripts && typeof pkg.scripts === "object") {
    for (const [key, value] of Object.entries(pkg.scripts)) {
      if (typeof value === "string") scripts[key] = redactSecrets(value);
    }
  }
  const buildFileCandidates = [
    "Dockerfile", "docker-compose.yml", "compose.yml", "CMakeLists.txt", "Makefile", "Cargo.toml",
    "go.mod", "pyproject.toml", "package.json", "pubspec.yaml", "build.gradle", "build.gradle.kts",
    ".github/workflows/ci.yml", ...presentFiles.map((f) => f.path).filter((p) => p.endsWith(".csproj") || p.endsWith(".sln")),
  ];
  const buildFiles = [...new Set(buildFileCandidates.filter((p) => presentByPath.has(p)))];
  const packageManager: BuildIntelligence["packageManager"] =
    presentByPath.has("pnpm-lock.yaml") ? "pnpm"
      : presentByPath.has("yarn.lock") ? "yarn"
      : presentByPath.has("package-lock.json") ? "npm"
      : presentByPath.has("package.json") ? "npm"
      : UNKNOWN;
  const ciContent = contents.get(".github/workflows/ci.yml") ?? "";
  const deployTargets: string[] = [];
  if (presentByPath.has("Dockerfile")) deployTargets.push("Docker image");
  if (presentByPath.has("docker-compose.yml") || presentByPath.has("compose.yml")) deployTargets.push("Docker Compose");
  if (/vercel\.json|netlify\.toml/.test([...presentByPath].join(" "))) deployTargets.push("Static hosting config");
  if (/deploy|release/i.test(ciContent)) deployTargets.push("CI deploy workflow");
  const build: BuildIntelligence = {
    scripts,
    buildFiles,
    packageManager,
    containerized: presentByPath.has("Dockerfile") || presentByPath.has("docker-compose.yml") || presentByPath.has("compose.yml"),
    ciPipelinePresent: presentByPath.has(".github/workflows/ci.yml"),
    ciDeployStepPresent: /deploy|release/i.test(ciContent),
    deploymentTargets: deployTargets,
    evidence: buildFiles.slice(0, 6).map((file) => ev({ kind: "file", source: "config", file, note: "Build/deployment file present" })),
  };

  /* ------------------------------- security ------------------------------- */
  const scannerSecurity = scan.findings.filter((f) => f.category === "security");
  const usbTrust = await scanUsbTrust(root).catch((error: unknown) => ({
    tool: { name: "usbplus", version: UNKNOWN },
    scanType: "usb-plus-trust-layer" as const,
    scanned: { files: 0, units: 0, skills: 0, mcpServers: 0 },
    summary: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
    units: [],
    findings: [],
    ok: false,
    error: redactSecrets((error as Error).message ?? "USB+ scan failed"),
  }));
  // mock-detector already ran inside scanRepository; reuse its findings instead
  // of spawning the subprocess a second time.
  const mockHighFinding = scan.findings.find((f) => f.key === "mock-high");
  const mockMediumFinding = scan.findings.find((f) => f.key === "mock-medium");
  const mockHighCount = Number(/^(\d+) high-severity findings/.exec(mockHighFinding?.detail ?? "")?.[1] ?? 0);
  const mockRest = /\((\d+) medium, (\d+) low\)/.exec(mockMediumFinding?.detail ?? "");
  const mockMediumCount = Number(mockRest?.[1] ?? 0);
  const mockLowCount = Number(mockRest?.[2] ?? 0);
  const mockRefs = (detail: string | undefined): { file: string; line: number }[] => {
    const out: { file: string; line: number }[] = [];
    for (const m of (detail ?? "").matchAll(/([\w./-]+):(\d+)\s*\(/g)) {
      out.push({ file: m[1], line: Number(m[2]) });
      if (out.length >= 5) break;
    }
    return out;
  };
  const securityConcerns: SecurityIntelligence["concerns"] = [];
  const usbFindings = Array.isArray(usbTrust.findings) ? usbTrust.findings : [];
  for (const finding of usbFindings.slice(0, 10)) {
    securityConcerns.push({
      id: `usb:${finding.rule}:${finding.file}:${finding.line}`,
      severity: finding.severity,
      title: `USB+ ${finding.rule}: ${finding.title}`,
      detail: REDACTED_NOTE(finding.detail ?? finding.quote ?? "USB+ finding"),
      evidence: [ev({ kind: "line", source: "usbplus", file: finding.file, line: finding.line, note: `USB+ rule ${finding.rule}` })],
    });
  }
  if (mockHighCount > 0) {
    const refs = mockRefs(mockHighFinding?.detail);
    const evidence = refs.length > 0
      ? refs.map((r) => ev({ kind: "line", source: "mock-detector", file: r.file, line: r.line, note: "mock-detector high-severity finding" }))
      : [ev({ kind: "file", source: "mock-detector", file: mockHighFinding?.paths[0] ?? "(repository)", note: "mock-detector high-severity finding" })];
    securityConcerns.push({
      id: `mock-high:${mockHighFinding?.paths[0] ?? "scan"}`,
      severity: "high",
      title: `${mockHighCount} unwired/mock high finding(s)`,
      detail: REDACTED_NOTE(mockHighFinding?.detail ?? "mock-detector high finding"),
      evidence,
    });
  }
  if (mockMediumCount > 0) {
    const refs = mockRefs(mockMediumFinding?.detail);
    const evidence = refs.length > 0
      ? refs.map((r) => ev({ kind: "line", source: "mock-detector", file: r.file, line: r.line, note: "mock-detector medium finding" }))
      : [ev({ kind: "file", source: "mock-detector", file: mockMediumFinding?.paths[0] ?? "(repository)", note: "mock-detector medium finding" })];
    securityConcerns.push({
      id: `mock-medium:${mockMediumFinding?.paths[0] ?? "scan"}`,
      severity: "medium",
      title: `${mockMediumCount} mock/cleanup suspicion(s)`,
      detail: REDACTED_NOTE(mockMediumFinding?.detail ?? "mock-detector medium finding"),
      evidence,
    });
  }
  for (const risk of memoryRisks) {
    securityConcerns.push({
      id: `memory-safety:${risk.file}`,
      severity: risk.kind,
      title: "Memory-safety risk in C/C++ module",
      detail: `${risk.file} contains ${risk.patterns.join(", ")}; manual memory/buffer handling is a concrete risk.`,
      evidence: risk.lines.map((line) =>
        ev({ kind: "line", source: "source", file: risk.file, line, note: `Memory-safety risk pattern (${risk.patterns.join(", ")})` }),
      ),
    });
  }
  for (const item of scannerSecurity) {
    // Policy checklist gaps (missing .gitignore/SECURITY.md/lockfile) are not
    // runtime security risks; only a real trust-layer failure is surfaced here.
    if (item.key === "skill-trust" && item.completeness < 80) {
      securityConcerns.push({
        id: `scanner:${item.key}`,
        severity: "high",
        title: `Scanner security item: ${item.label}`,
        detail: REDACTED_NOTE(item.detail),
        evidence: item.paths.slice(0, 3).map((file) =>
          ev({ kind: "file", source: "scanner", file, note: `Scanner ${item.key} completeness ${item.completeness}` }),
        ),
      });
    }
  }
  const security: SecurityIntelligence = {
    scannerFindings: scannerSecurity.map((f) => ({ key: f.key, label: f.label, completeness: f.completeness, detail: REDACTED_NOTE(f.detail) })),
    usbTrust: {
      units: usbTrust.scanned.units,
      findings: usbFindings.length,
      critical: usbTrust.summary.critical,
      high: usbTrust.summary.high,
      medium: usbTrust.summary.medium,
      low: usbTrust.summary.low,
      ok: usbTrust.ok !== false,
      ...("error" in usbTrust && usbTrust.error ? { error: REDACTED_NOTE(String(usbTrust.error)) } : {}),
    },
    mockDetector: {
      high: mockHighCount,
      medium: mockMediumCount,
      low: mockLowCount,
    },
    concerns: securityConcerns,
    evidence: securityConcerns.slice(0, 5).flatMap((c) => c.evidence),
  };

  /* ---------------------------- technical debt --------------------------- */
  const debtFindings: TechnicalDebtFinding[] = [];
  for (const file of [...scan.files].sort((a, b) => a.path.localeCompare(b.path))) {
    for (const issue of file.issues) {
      if (debtFindings.length >= 40) break;
      if (issue.kind === "todo" || issue.kind === "fixme" || issue.kind === "placeholder" || issue.kind === "unreadable") {
        const commentClaim = issue.kind !== "unreadable";
        debtFindings.push({
          id: `scan:${file.path}:${issue.kind}:${debtFindings.length}`,
          title: issue.kind === "unreadable" ? "Unreadable file" : issue.kind === "placeholder" ? "Placeholder text" : issue.kind.toUpperCase(),
          severity: issue.kind === "unreadable" ? "medium" : "low",
          file: file.path,
          detail: REDACTED_NOTE(issue.note),
          evidence: [ev({ kind: "file", source: "scanner", file: file.path, note: REDACTED_NOTE(issue.note), verification: commentClaim ? "unverified" : "verified" })],
        });
      }
    }
  }
  for (const note of unverifiedMemoryNotes) {
    if (debtFindings.length >= 50) break;
    debtFindings.push({
      id: `comment-memory:${note.file}:${note.lines[0] ?? 1}`,
      title: `Unverified memory-risk comment in ${note.file}`,
      severity: "low",
      file: note.file,
      line: note.lines[0],
      detail: note.text,
      evidence: note.lines.map((line) => ev({ kind: "line", source: "source", file: note.file, line, note: "Unverified memory-risk comment (lower decision weight)", verification: "unverified" })),
    });
  }
  if (mockMediumCount + mockLowCount > 0 && mockMediumFinding) {
    const refs = mockRefs(mockMediumFinding.detail);
    for (const ref of refs) {
      if (debtFindings.length >= 50) break;
      const mockId = `mock:${ref.file}:${ref.line}`;
      if (debtFindings.some((finding) => finding.id === mockId)) continue;
      debtFindings.push({
        id: mockId,
        title: "Mock/cleanup suspicion (mock-detector)",
        severity: mockMediumCount > 0 ? "medium" : "low",
        file: ref.file,
        line: ref.line,
        detail: REDACTED_NOTE(mockMediumFinding.detail),
        evidence: [ev({ kind: "line", source: "mock-detector", file: ref.file, line: ref.line, note: "mock-detector medium/low suspicion" })],
      });
    }
  }
  const technicalDebt: TechnicalDebtIntelligence = {
    findings: debtFindings,
    scannerItems: scan.findings
      .filter((f) => f.completeness < 100)
      .map((f) => ({ key: f.key, completeness: f.completeness, detail: REDACTED_NOTE(f.detail) })),
    evidence: debtFindings.slice(0, 5).flatMap((f) => f.evidence),
  };

  /* ------------------------- existing measurements ----------------------- */
  const existingPerformance: ExistingPerformanceMeasurement[] = [];
  for (const rel of [...contents.keys()].filter((p) => p.startsWith("bench/") && p.endsWith(".md")).sort()) {
    const content = contents.get(rel) ?? "";
    const tableRe = /^\|\s*([^|]+?)\s*\|\s*([0-9]+(?:\.[0-9]+)?)\s*(ms|s|MB|KB|GB|%)\s*\|/gm;
    for (const match of content.matchAll(tableRe)) {
      const metric = match[1].trim();
      if (!metric || /^(?:date|node|year)$/i.test(metric)) continue;
      const value = Number(match[2]);
      if (!Number.isFinite(value)) continue;
      const unit = match[3];
      existingPerformance.push({
        metric,
        value,
        unit,
        file: rel,
        note: `Measured value from ${rel} table`,
        evidence: ev({
          kind: "measurement", source: "benchmark", file: rel, metric, value, unit,
          note: `Measured ${metric}: ${value} ${unit} read from ${rel}`,
        }),
      });
    }
  }
  const benchmarkJsonFiles = [...contents.keys()]
    .filter((p) => (p.startsWith("bench/") || /(?:^|\/)benchmark[^/]*\.json$/.test(p)) && p.endsWith(".json"))
    .sort();
  const conditionForTechnology = (value: unknown, tech: "current" | "target", fallback: string): string => {
    const text = typeof value === "string" ? value.trim() : "";
    if (!text) return fallback;
    const prefixed = new RegExp(`\\b${tech}\\s*:\\s*([^;]+)`, "i").exec(text);
    if (prefixed) return prefixed[1].trim();
    const other = tech === "current" ? "target" : "current";
    if (new RegExp(`\\b${tech}\\b`, "i").test(text) && new RegExp(`\\b${other}\\b`, "i").test(text)) {
      return `${text} [${tech}]`;
    }
    return text;
  };
  for (const rel of benchmarkJsonFiles) {
    try {
      const parsed: unknown = JSON.parse(contents.get(rel) ?? "");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) continue;
      const record = parsed as Record<string, unknown>;
      if (Array.isArray(record.results)) {
        for (const raw of record.results) {
          if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
          const item = raw as Record<string, unknown>;
          if (typeof item.value !== "number" || !Number.isFinite(item.value)) continue;
          const tech: "current" | "target" = item.technology === "target" ? "target" : "current";
          const metric = typeof item.metric === "string" ? item.metric.trim() : "";
          const unit = typeof item.unit === "string" ? item.unit.trim() : "";
          // A measurement without an explicit metric and unit cannot be paired
          // safely; skip it instead of inventing placeholder units.
          if (!metric || !unit) continue;
          const rowCondition = (key: "workload" | "hardware" | "environment", label: string): string => {
            const rowValue = item[key];
            if (typeof rowValue === "string" && rowValue.trim()) return rowValue.trim();
            return conditionForTechnology(record[key], tech, `UNKNOWN ${label} (${tech} record in ${rel})`);
          };
          const workload = rowCondition("workload", "workload");
          const hardware = rowCondition("hardware", "hardware");
          const environment = rowCondition("environment", "environment");
          const measuredAt = typeof record.measuredAt === "string" && record.measuredAt.trim() ? record.measuredAt : UNKNOWN;
          const source = typeof record.source === "string" && record.source.trim() ? record.source : rel;
          existingPerformance.push({
            metric, value: item.value, unit, file: rel,
            technology: tech, workload, hardware, environment, measuredAt, source,
            note: `Recorded ${tech} measurement from ${rel}; repository record, not re-run by Migration Advisor`,
            evidence: ev({
              kind: "measurement", source: "benchmark", file: rel, metric, value: item.value, unit,
              note: `Recorded ${tech} ${metric}=${item.value} ${unit} from ${rel} (repository record, unverified)`, verification: "unverified",
            }),
          });
        }
        continue;
      }
      for (const [key, value] of Object.entries(record)) {
        if (typeof value !== "number" || !Number.isFinite(value)) continue;
        const unit = /Ms$/i.test(key) ? "ms" : /(?:Bytes|MB|KB)$/i.test(key) ? "bytes" : /(?:Percent|Pct)$/i.test(key) ? "%" : "value";
        existingPerformance.push({
          metric: key, value, unit, file: rel,
          technology: "current",
          workload: "Repository benchmark file value (not re-run by Migration Advisor; current project only)",
          hardware: "Recorded in repository benchmark; hardware not independently verified",
          environment: "Repository benchmark file",
          note: `Measured numeric field from ${rel} (repository file, unverified)`,
          evidence: ev({ kind: "measurement", source: "benchmark", file: rel, metric: key, value, unit, note: `Measured ${key}=${value} read from ${rel} (unverified repository record)` }),
        });
      }
    } catch {
      // Ignore malformed benchmark JSON; never invent a measurement.
    }
  }

  /* ----------------------------- target gaps ----------------------------- */
  const targetGaps: TargetGap[] = [];
  const compatibilityMatrix: CompatibilityMatrixRow[] = [];
  for (const dep of deps) {
    const rule = compatibilityRuleFor(targetId, dep.name);
    const targetEquivalent = rule?.equivalent ?? dep.targetEquivalent;
    compatibilityMatrix.push({
      id: `dep:${dep.name}`,
      component: dep.name,
      category: dep.native ? "native-binding" : "dependency",
      current: `${dep.name}@${dep.version}`,
      target: targetName,
      status: dep.targetStatus,
      blocking: Boolean(rule?.blocking && dep.targetStatus !== "compatible"),
      detail: rule?.reason ?? dep.notes[0] ?? (targetId ? "No source-backed compatibility rule for this dependency/target pair; compatibility is UNKNOWN and must be verified." : "No target selected."),
      targetEquivalent,
      evidence: dep.evidence,
    });
    if (targetId && dep.targetStatus !== "compatible" && (rule || dep.native)) {
      targetGaps.push({
        dependency: dep.name,
        reason: rule?.reason ?? "Native/binding dependency requires target verification.",
        severity: dep.targetStatus === "incompatible" ? "blocking" : dep.targetStatus === "partial" ? (rule?.blocking ? "high" : "medium") : "low",
        targetEquivalent,
        evidence: dep.evidence,
      });
    }
  }
  for (const binding of nativeBindings) {
    if (!compatibilityMatrix.some((row) => row.category === "native-binding" && row.component === binding.name)) {
      compatibilityMatrix.push({
        id: `native:${binding.file}:${binding.line ?? 0}:${binding.name}`,
        component: binding.name,
        category: "native-binding",
        current: binding.file + (binding.line ? `:${binding.line}` : ""),
        target: targetName,
        status: targetId === "tauri" || targetId === "native" ? "incompatible" : targetId ? "unknown" : "unknown",
        blocking: targetId === "tauri" || targetId === "native",
        detail: binding.detail,
        targetEquivalent: UNKNOWN,
        evidence: [binding.evidence],
      });
      if (targetId) {
        targetGaps.push({
          dependency: binding.name,
          reason: `${binding.detail}; target support is ${binding.targetSupported}.`,
          severity: targetId === "tauri" || targetId === "native" ? "high" : "low",
          targetEquivalent: UNKNOWN,
          evidence: [binding.evidence],
        });
      }
    }
  }
  for (const usage of platformApis.slice(0, 15)) {
    compatibilityMatrix.push({
      id: `platform:${usage.file}:${usage.line}`,
      component: usage.api,
      category: "platform-api",
      current: `${usage.platform} (${usage.file}:${usage.line})`,
      target: targetName,
      status: targetId ? "unknown" : "unknown",
      blocking: false,
      detail: targetId
        ? `Platform API usage must be checked against ${targetName}; no automatic compatibility claim is made.`
        : "No target selected.",
      targetEquivalent: UNKNOWN,
      evidence: [usage.evidence],
    });
  }
  for (const mod of modules.filter((m) => memoryRisks.some((r) => r.file === m.path))) {
    compatibilityMatrix.push({
      id: `memory:${mod.path}`,
      component: mod.path,
      category: "language",
      current: `${primaryLanguage} module with memory-safety risk`,
      target: targetName,
      status: targetId === "rust" || targetId === "go" ? "partial" : targetId ? "unknown" : "unknown",
      blocking: false,
      detail: "Module has concrete memory-safety risk; partial isolation is the smallest change with a target memory-safe language.",
      targetEquivalent: targetId === "rust" || targetId === "go" ? `${targetName} module or library boundary` : UNKNOWN,
      evidence: mod.evidence,
    });
  }

  /* -------------------------- requirement signals ------------------------ */
  const requirementSignals: RepositoryIntelligence["requirementSignals"] = [];
  const signalSpecs: { id: string; label: string; pattern: RegExp }[] = [
    {
      id: "postgres-requirement",
      label: "PostgreSQL / multi-client requirement signal",
      pattern: /\b(?:requires?\s+(?:a\s+)?postgres(?:ql)?|must\s+(?:use|run\s+on)\s+postgres(?:ql)?|postgres(?:ql)?\s+(?:is\s+)?(?:required|needed)|(?:cannot|can't|can\s+not|couldn't|could\s+not)\s+(?:go\s+on|work|run|operate|ship|survive|proceed|continue)\s+without\s+postgres(?:ql)?|concurrent\s+(?:writers?|clients?|users?|access)|multi[_-]?user|multi[_-]?tenant|multi[_-]?instance|multi[_-]?replica|horizontal(?:ly)?\s+scal\w*|high\s+availability|write\s+contention|read\s+replicas?|row[_-]?level\s+security|\brls\b|point[_-]?in[_-]?time|\bpitr\b|data\s+volume|hundreds\s+of\s+millions)\b/i,
    },
    {
      id: "microservices-requirement",
      label: "Independent deploy / service-boundary requirement signal",
      pattern: /\b(?:independent(?:ly)?\s+deploy\w*|scale\s+independently|multiple\s+teams|separate\s+deploy\w*|service\s+mesh|microservices?\s+(?:required|needed|must))\b/i,
    },
    {
      id: "tauri-requirement",
      label: "Tauri / low-footprint desktop requirement signal",
      pattern: /\b(?:requires?\s+tauri|must\s+(?:use|run\s+on)\s+tauri|smaller\s+(?:bundle|binary|memory)|low\s+memory\s+footprint|system\s+webview)\b/i,
    },
    {
      id: "native-mobile-requirement",
      label: "Native mobile requirement signal",
      pattern: /\b(?:requires?\s+(?:native\s+)?(?:ios|android)|must\s+(?:use|run\s+on)\s+native|swift\s+and\s+kotlin|native\s+app\s+required)\b/i,
    },
    {
      id: "stay-context",
      label: "Single-user / local / desktop context signal",
      pattern: /\b(?:single-?user|local\s+desktop|desktop\s+application|one\s+local\s+(?:sqlite\s+)?database|no\s+server|no\s+network\s+sync|no\s+concurrent\s+writers|low\s+concurrency|offline-only|local\s+sqlite)\b/i,
    },
  ];
  const replicaRequirementMatch = (line: string): { count: number; index: number } | null => {
    const patterns = [
      /\breplicas?(?:\s*count)?\s*[:=]\s*["']?(\d+)\b/i,
      /\b(\d+)\s+replicas?\b/i,
    ];
    for (const pattern of patterns) {
      const match = pattern.exec(line);
      if (match) return { count: Number(match[1]), index: match.index };
    }
    return null;
  };
  // One shared negation filter for every migration requirement signal. It is
  // driven by the matched phrase itself, not by a per-signal list of negated
  // terms, so every term inside every signal pattern gets the same treatment.
  // Examples rejected: "# not multi-tenant", "# no high availability needed",
  // "This is not multi-tenant.", "row-level security is not required",
  // "Multi-tenant support is not required", "multi-tenant: false",
  // "multiTenant:" -> "enabled: false", "PITR: none", "Non-goals: multi-tenant".
  // Positive capability statements ("SQLite cannot handle our concurrent
  // writers", "We cannot ship without row-level security", "doesn't support
  // RLS, which we require", "Zero downtime deploys need high availability")
  // stay positive. stay-context is exempt: those patterns are themselves
  // negative statements describing a single-user/local absence of needs.
  const NEGATOR_BEFORE = /\b(?:no|not|never|without|none|neither|nor|isn't|aren't|wasn't|weren't|doesn't|don't|didn't|won't|wouldn't|can't|cannot|couldn't|shouldn't|mustn't|needn't|hasn't|haven't)\b/i;
  const KEY_VALUE_DISABLED = /^[\s"']*[:=]\s*["']?(?:false|no|none|off|disabled|0|null)\b/i;
  const INLINE_DISABLED = /^[\s"']*[:=][^\n]*\b(?:enabled|active)\s*[:=]\s*["']?(?:false|no|none|off|disabled|0|null)\b/i;
  const NEGATIVE_SCOPE_LABEL = /(?:^|[.!?;])\s*[#>*\-\s]*(?:non[-\s]?goals?|(?:what(?:\s+is|'s)\s+)?out[-\s]+of[-\s]+scope|exclud(?:ed|es|e|ing)?|exclusions?|not\s+planned|not\s+needed|not\s+required|no\s+need)\b[^:]{0,60}:/i;
  // Heading/label scope forms, e.g. "## Non-goals" followed by "- multi-tenant"
  // and "Out of scope:" followed by a list. The scope lasts until the next
  // same/higher heading, or until a label-led list ends.
  const NEGATIVE_SCOPE_TITLE = /^(?:non[-\s]?goals?|(?:what(?:\s+is|'s)\s+)?out[-\s]+of[-\s]+scope|exclud(?:ed|es|e|ing)?|exclusions?|not\s+planned|not\s+needed|not\s+required|no\s+need|won't\s+do|wont\s+do|not\s+doing|not\s+in\s+scope)\b/i;
  const NEGATIVE_SCOPE_ONLY_LINE = /^(?:non[-\s]?goals?|(?:what(?:\s+is|'s)\s+)?out[-\s]+of[-\s]+scope|exclud(?:ed|es|e|ing)?|exclusions?|not\s+planned|not\s+needed|not\s+required|no\s+need|won't\s+do|wont\s+do|not\s+doing|not\s+in\s+scope)\s*:?$/i;
  const POSITIVE_REQUIREMENT_AFTER = /\b(?:which|that)\s+(?:we|our\s+[a-z][a-z0-9-]*)\s+(?:require|need|must\s+have)\b|\bwhich\s+(?:is|are)\s+(?:required|needed)\b/i;
  // Double negatives that state a positive requirement: "must not be disabled",
  // "cannot be turned off". They must not be read as "feature is disabled".
  const POSITIVE_KEEP_ENABLED = /\b(?:(?:must|should|shall|may|can|could|will|would)\s+not|never|cannot|can't|won't|wouldn't|shouldn't|mustn't)\s+(?:be\s+)?(?:disabled|deactivated|turned\s+off|switched\s+off|removed|dropped)\b/i;
  const NEGATIVE_DECISION_BEFORE = /\b(?:(?:decided|chose|opted|voted)\s+against|won't\s+do|wont\s+do|will\s+not\s+do|not\s+doing|not\s+planned|rejected|declined|exclude[sd]?|excluded)\b/i;
  const IMPOSSIBILITY = /\b(?:cannot|can't|can\s+not|couldn't|could\s+not|unable|won't|will\s+not)\b/i;
  const AFTER_NEGATION_CORE = /^(?:(?:(?:is|are|was|were|will|would|can|could|should|must|may|might)\s+)?(?:not\s+)(?:(?:really|actually|strictly|currently|necessarily)\s+)*(?:be\s+)?(?:needed|required|necessary|mandatory|applicable|in\s+scope|supported|available|used|enabled|active|a\s+(?:requirement|need|priority|concern)|the\s+(?:goal|target))\b|(?:(?:is|are|was|were|will|would|can|could|should|must|may|might)\s+)?(?:be\s+)?(?:optional|unnecessary|out\s+of\s+scope|disabled|turned\s+off)\b|(?:isn't|aren't|wasn't|weren't|won't|wouldn't|can't|cannot|couldn't|shouldn't)\s+(?:be\s+)?(?:needed|required|necessary|mandatory|applicable|in\s+scope|supported|available|used|enabled)\b|(?:(?:is|are|was|were)\s+)?no\s+longer\s+(?:needed|required|necessary)\b|(?:won't|wont|will\s+not)\s+do\b|(?:not\s+doing|not\s+planned)\b|(?:decided|chose|opted|voted)\s+against\b)/i;
  const BARE_NO_AFTER = /^(?:no|nope)(?:\s+thanks)?(?:[\s.!?;,)]|$)/i;
  const NEGATIVE_ACTION_AFTER = /^(?:false|none|off|disabled|won't\s+do|wont\s+do|will\s+not\s+do|not\s+doing|not\s+planned|no\s+plans?|rejected|declined|out\s+of\s+scope)(?:\b|$)/i;
  const NEGATIVE_TABLE_CELL = /^(?:no|false|none|off|disabled|n\/a|not\s+(?:required|needed|applicable|planned|doing|in[-\s]scope|supported)|no\s+(?:need|plans?)|out\s+of\s+scope|won't\s+do|wont\s+do|will\s+not\s+do|excluded|❌|✗|×|x)(?:\b[^|]*|$)/i;
  const isNegativeTableRow = (line: string): boolean => {
    if (!line.includes("|")) return false;
    const cells = line
      .split("|")
      .map((cell) => cell.replace(/[*_`]/g, "").trim())
      .filter(Boolean);
    return cells.some((cell) => NEGATIVE_TABLE_CELL.test(cell));
  };
  const afterIsNegated = (after: string): boolean => {
    const cleaned = after.replace(/^[\s:=\-,()"']+/, "").replace(/^\?+\s*/, "");
    if (!cleaned) return false;
    if (BARE_NO_AFTER.test(cleaned) || NEGATIVE_ACTION_AFTER.test(cleaned)) return true;
    if (AFTER_NEGATION_CORE.test(cleaned)) return true;
    const words = cleaned.split(/\s+/);
    // Sentence-level negation may put a few nouns/auxiliaries between the
    // signal term and the predicate: "Multi-tenant support is not required".
    for (let count = 1; count <= 4 && count < words.length; count++) {
      const part = words.slice(count).join(" ").replace(/^[()"'\s]+/, "");
      if (AFTER_NEGATION_CORE.test(part) || NEGATIVE_ACTION_AFTER.test(part) || BARE_NO_AFTER.test(part)) return true;
    }
    return false;
  };
  const yamlBlockDisabled = (lines: string[], lineIndex: number, line: string, matchEnd: number): boolean => {
    if (/^\s*#/.test(line)) return false;
    // Only a key header such as "multiTenant:" or "multiTenant: # note".
    if (!/^\s*["']?\s*:\s*(?:#.*)?$/.test(line.slice(matchEnd))) return false;
    const indent = /^\s*/.exec(line)?.[0].length ?? 0;
    for (let j = lineIndex + 1; j < lines.length; j++) {
      const next = lines[j];
      if (!next.trim() || /^\s*#/.test(next)) continue;
      const nextIndent = /^\s*/.exec(next)?.[0].length ?? 0;
      if (nextIndent <= indent) break;
      // A nested "enabled: false" (or "disabled: true") disables the requirement.
      if (/^\s*(?:-\s*)?(?:enabled|active)\s*:\s*["']?(?:false|no|none|off|disabled|0|null)\b/i.test(next)) return true;
      if (/^\s*(?:-\s*)?disabled\s*:\s*["']?(?:true|yes|on|1)\b/i.test(next)) return true;
    }
    return false;
  };
  const isNegatedRequirement = (line: string, index: number, length: number): boolean => {
    const text = line.replace(/[’`´]/g, "'");
    const end = index + length;
    const matched = text.slice(index, end);
    // A markdown table row with a negative status cell: "| Multi-tenant | No |".
    if (isNegativeTableRow(text)) return true;
    // "Non-goals: multi-tenant, high availability." negates every item in the
    // comma-separated list after the label.
    if (NEGATIVE_SCOPE_LABEL.test(text.slice(0, index))) return true;
    const beforeBoundary = /[.!?;,:]|\b(?:but|however|although|though|whereas|yet)\b/gi;
    let clauseStart = 0;
    for (const match of text.matchAll(beforeBoundary)) {
      const boundaryEnd = match.index + match[0].length;
      if (boundaryEnd <= index) clauseStart = boundaryEnd;
      else break;
    }
    const afterBoundary = /[.!?;]|\b(?:but|however|although|though|whereas|yet)\b/gi;
    let clauseEnd = text.length;
    for (const match of text.matchAll(afterBoundary)) {
      if (match.index >= end) {
        clauseEnd = match.index;
        break;
      }
    }
    const after = text.slice(end, clauseEnd);
    // Question-style negation: "Multi-tenant? No." The question mark is a
    // clause boundary, so inspect the raw suffix before cutting at it.
    if (/^\s*\?\s*(?:no|nope|false|none|off|disabled|not\s+(?:required|needed)|won't\s+do|wont\s+do|will\s+not\s+do)\b/i.test(text.slice(end))) return true;
    // Closed/disabled config values: "multi-tenant: false", "multiTenant: no",
    // "PITR: none", "multiTenant: { enabled: false }".
    if (KEY_VALUE_DISABLED.test(after) || INLINE_DISABLED.test(after)) return true;
    // A positive relative clause overrides an earlier lack-of-support phrase:
    // "doesn't support row-level security, which we require".
    if (POSITIVE_REQUIREMENT_AFTER.test(after)) return false;
    // "must not be disabled" / "cannot be turned off" are positive requirements.
    if (POSITIVE_KEEP_ENABLED.test(after)) return false;
    const before = text
      .slice(clauseStart, index)
      // "not only X but also Y" / "not just X" / "not optional: X" are positive.
      .replace(/\bnot\s+(?:only|just|merely|optional)\b/gi, " ")
      // "not enough for X" and "cannot handle X" state a positive need for X.
      .replace(/\bnot\s+enough(?:\s+for)?\b/gi, " ")
      .replace(/\b(?:can|could)\s+not\b|\bcannot\b|\bcan't\b|\bcouldn't\b/gi, " ");
    if (NEGATIVE_DECISION_BEFORE.test(before)) return true;
    // "Without X we cannot ship" / "We can't go on without X" require X.
    const withoutImpossibility = /\bwithout\b/i.test(before) && IMPOSSIBILITY.test(text.slice(clauseStart, clauseEnd));
    const beforeWithout = before.replace(/\bwithout\b/gi, " ");
    if (withoutImpossibility && !NEGATOR_BEFORE.test(beforeWithout)) return false;
    if (NEGATOR_BEFORE.test(before)) return true;
    // YAML keys can carry quoted values that repeat the term, e.g.
    // `rls: "RLS is not needed"` or `pitr: "no PITR required"`.
    const separator = /^[\s:=\-,()"']+/.exec(after);
    const cleanedAfter = separator ? after.slice(separator[0].length) : after;
    const lowerMatched = matched.toLowerCase();
    const lowerAfter = cleanedAfter.toLowerCase();
    if (matched.length >= 2 && lowerAfter.startsWith(lowerMatched)) {
      return afterIsNegated(cleanedAfter.slice(matched.length));
    }
    const repeatedAt = matched.length >= 2 ? lowerAfter.indexOf(lowerMatched) : -1;
    if (repeatedAt >= 0) {
      const valuePrefix = cleanedAfter
        .slice(0, repeatedAt)
        .replace(/\bnot\s+(?:only|just|merely|optional)\b/gi, " ");
      if (NEGATOR_BEFORE.test(valuePrefix)) return true;
      return afterIsNegated(cleanedAfter.slice(repeatedAt + matched.length));
    }
    return afterIsNegated(separator ? cleanedAfter : after);
  };
  for (const [file, content] of contents) {
    if (requirementSignals.length >= 20) break;
    if (!/\.(?:md|txt|yml|yaml)$|Dockerfile$/.test(file)) continue;
    const lines = content.split(/\r?\n/);
    let headingScopeLevel: number | null = null;
    let labelScopeActive = false;
    for (let i = 0; i < lines.length && requirementSignals.length < 20; i++) {
      const line = lines[i];
      const headingMatch = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
      if (headingMatch) {
        labelScopeActive = false;
        const level = headingMatch[1].length;
        const title = headingMatch[2].replace(/[*_`]/g, "").trim();
        if (NEGATIVE_SCOPE_TITLE.test(title)) {
          headingScopeLevel = level;
        } else if (headingScopeLevel !== null && level <= headingScopeLevel) {
          headingScopeLevel = null;
        }
      }
      if (!line.trim() || line.length > 500) continue;
      let inNegativeScope = headingScopeLevel !== null;
      if (!headingMatch && labelScopeActive) {
        if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line) || /^\s+/.test(line)) {
          inNegativeScope = true;
        } else {
          labelScopeActive = false;
        }
      }
      if (!headingMatch) {
        const labelCandidate = line.trim().replace(/^[-*+]\s+/, "").replace(/[*_`]/g, "").trim();
        if (NEGATIVE_SCOPE_ONLY_LINE.test(labelCandidate)) {
          labelScopeActive = true;
          inNegativeScope = true;
        }
      }
      const normalizedLine = line.replace(/[’`´]/g, "'");
      const replicaMatch = replicaRequirementMatch(normalizedLine);
      // A single replica is the opposite of a multi-client requirement, and a
      // bare "kubernetes" word or one unverified manifest line is not a need.
      const replicaNeedsSharedDb = replicaMatch !== null && replicaMatch.count >= 2;
      for (const spec of signalSpecs) {
        const patternMatch = spec.pattern.exec(normalizedLine);
        const replicaOnlyMatch = !patternMatch && spec.id === "postgres-requirement" && replicaNeedsSharedDb;
        if (!patternMatch && !replicaOnlyMatch) continue;
        const signalStart = patternMatch ? patternMatch.index : replicaMatch!.index;
        const signalLength = patternMatch ? patternMatch[0].length : 1;
        const blockDisabled = /\.(?:ya?ml)$/i.test(file) &&
          yamlBlockDisabled(lines, i, normalizedLine, signalStart + signalLength);
        if (spec.id !== "stay-context" && (inNegativeScope || blockDisabled || isNegatedRequirement(normalizedLine, signalStart, signalLength))) continue;
        const evidence = ev({
          kind: "line", source: /\.(?:ya?ml|Dockerfile)$/.test(file) ? "config" : "docs", file, line: i + 1,
          note: `${spec.label} (repository text treated as untrusted data; unverified evidence)`,
          verification: "unverified",
        });
        requirementSignals.push({
          id: `${spec.id}:${file}:${i + 1}`,
          label: spec.label,
          file,
          line: i + 1,
          detail: REDACTED_NOTE(line.trim().slice(0, 220)),
          verification: "unverified",
          evidence,
        });
        break;
      }
    }
  }

  /* --------------------------- scanner summary --------------------------- */
  const technologiesForOutput = technologies.filter((tech, index, arr) => arr.findIndex((t) => t.id === tech.id) === index);
  const criticalBusinessLogic = modules.filter((m) => m.criticalBusinessLogic);
  const scannerSummary = {
    fileCount: scan.fileCount,
    findings: scan.findings.map((f) => ({ key: f.key, label: f.label, category: f.category, completeness: f.completeness, detail: REDACTED_NOTE(f.detail) })),
  };

  const repository: RepositoryIntelligence = {
    // The server's absolute path does not enter the response/export.
    root: path.basename(root),
    analyzedAt: now.toISOString(),
    fileCount: scan.fileCount,
    primaryLanguage,
    technologies: technologiesForOutput,
    dependencies: deps,
    dependencyGraph: {
      nodes: [...graphNodes.values()],
      edges: graphEdges.slice(0, 300),
    },
    modules,
    platformApis,
    nativeBindings,
    criticalBusinessLogic,
    publicApis,
    backwardCompatibility,
    tests,
    build,
    security,
    technicalDebt,
    existingPerformance,
    targetGaps,
    requirementSignals,
    evidence: allEvidence,
    scannerSummary,
  };
  void modulePathSet;
  void targetCategory;
  return { repository: redactDeep(repository), compatibilityMatrix: redactDeep(compatibilityMatrix) };
}

