/**
 * unwired-detector — finds "written but unwired" code (the version of
 * mock-detector with blind spots closed, FO-2).
 *
 * `tools/mock-detector.mjs` missed two things (see docs/VERIFICATION-ENGINE.md
 * "From mock-detector to Verification Engine"):
 *
 *  (a) Module called only by tests — when counting an exported symbol's "usage",
 *      references inside `*.test.*` / `*.spec.*` / `__tests__/` / `test(s)/`
 *      were also counted as production callers. Real case: AJANOS
 *      `subagents/` — 12/12 tests pass, zero callers in production
 *      (except the re-export at `runtime/src/index.ts:25`). This tool does NOT
 *      count test files or "re-export only" index files as callers.
 *
 *  (b) Client → missing route — client code calls `fetch("/api/...")` but the
 *      route does not exist on the server (on servers defined with a custom router / OpenAPI,
 *      the `app/**\/route.ts` pattern alone is insufficient).
 *      Only client strings STARTING with literal `/api/` are counted —
 *      third-party/other service calls like `${baseUrl}/api/...` are excluded.
 *
 * Reference: verification-engine/src/staticAnalysis.ts (blind spots were
 * closed there — logic was modeled, not imported; the two projects do not link
 * to each other's code).
 *
 * LIMITATION: no AST parser (regex/line based). Dynamic export names,
 * multi-level re-export chains and computed route paths may be missed.
 * This is a SUSPICION list, not evidence.
 */

import fs from "node:fs";
import path from "node:path";

export type UnwiredKind =
  | "test-only-module"
  | "client-route-orphan"
  | "route-missing-from-openapi";

export interface UnwiredFinding {
  id: string;
  kind: UnwiredKind;
  severity: "high" | "medium" | "low";
  file: string;
  line: number;
  detail: string;
  why: string;
}

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "out",
  "coverage",
  ".turbo",
  ".cache",
  "vendor",
  "diger",
  ".workspaces",
  "__pycache__",
  ".venv",
]);

const CODE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);

/** `*.test.*`, `*.spec.*`, `__tests__/`, `test/`, `tests/` — blind spot (a). */
export function isTestFile(rel: string): boolean {
  return (
    /(^|\/)__tests__(\/|$)/.test(rel) ||
    /(^|\/)(test|tests)\//.test(rel) ||
    /\.(test|spec)\.[cm]?[tj]sx?$/.test(rel)
  );
}

export function walkCodeFiles(root: string): string[] {
  const files: string[] = [];
  const abs = path.resolve(root);
  (function walk(dir: string) {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name)) continue;
        walk(full);
      } else if (e.isFile() && CODE_EXT.has(path.extname(e.name))) {
        files.push(full);
      }
    }
  })(abs);
  return files;
}

/** Reads files as a relative path -> content map (skips unreadable files). */
export function readAll(root: string, files: string[]): Map<string, string> {
  const abs = path.resolve(root);
  const map = new Map<string, string>();
  for (const f of files) {
    try {
      const text = fs.readFileSync(f, "utf8");
      const rel = path.relative(abs, f).split(path.sep).join("/");
      map.set(rel, text);
    } catch {
      /* skip unreadable */
    }
  }
  return map;
}

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

function stripLineComments(text: string): string {
  return text
    .split("\n")
    .map((ln) => ln.replace(/(^|[^:"'`])\/\/.*$/, "$1"))
    .join("\n");
}

function stripAllComments(text: string): string {
  const noBlock = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  return stripLineComments(noBlock);
}

/** Does the whole file consist only of `export * from ...` / `export { x } from ...` lines?
 * (index.ts pattern — looks at content, not filename.) A reference from such a file
 * does not count as "usage", because the file itself may also be unwired. */
function isPureReexportFile(text: string): boolean {
  const lines = stripLineComments(text)
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return false;
  return lines.every((l) => /^export\s+(\*|type\s*\*|\{[^}]*\}|type\s*\{[^}]*\})\s*from\s+["'`]/.test(l));
}

const FRAMEWORK_NAMES = new Set([
  "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS",
  "default", "metadata", "generateMetadata", "generateStaticParams",
  "generateViewport", "middleware", "config", "dynamic", "revalidate",
  "runtime", "loader", "action", "handler",
]);

const EXPORT_DECL_RE = /^export\s+(?:async\s+)?(?:function\s*\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm;

export interface TestOnlyModuleOptions {
  minNameLength?: number;
}

/** Blind spot (a): exported symbols with no callers in production.
 * Test files and "re-export only" files are not counted as callers. */
export function findTestOnlyModules(root: string, opts: TestOnlyModuleOptions = {}): UnwiredFinding[] {
  const minNameLength = opts.minNameLength ?? 3;
  const files = walkCodeFiles(root);
  const src = readAll(root, files);

  const reexportOnlyFiles = new Set<string>();
  for (const [rel, text] of src) {
    if (isTestFile(rel)) continue;
    if (isPureReexportFile(text)) reexportOnlyFiles.add(rel);
  }

  const stripped = new Map<string, string>();
  for (const [rel, text] of src) stripped.set(rel, stripAllComments(text));

  const findings: UnwiredFinding[] = [];
  let seq = 0;

  for (const [rel, text] of stripped) {
    if (isTestFile(rel)) continue; // only exports in production files are candidates
    if (/\.d\.ts$/.test(rel)) continue;

    for (const m of text.matchAll(EXPORT_DECL_RE)) {
      const name = m[1];
      if (!name || name.length < minNameLength || FRAMEWORK_NAMES.has(name)) continue;
      if (/^__.*(ForTests)?$/.test(name) || /ForTests$/.test(name)) continue;

      const needle = new RegExp("\\b" + name.replace(/[$]/g, "\\$") + "\\b", "g");

      let prodCallers = 0;
      let testCallers = 0;
      let onlyReexportRefs = 0;

      for (const [rel2, text2] of stripped) {
        const isSelf = rel2 === rel;
        const isTest = isTestFile(rel2);
        const isReexportOnly = reexportOnlyFiles.has(rel2);

        let hits = 0;
        for (const _ of text2.matchAll(needle)) hits++;
        if (hits === 0) continue;

        if (isSelf) {
          if (hits > 1) prodCallers++; // also used in the same file outside the definition
          continue;
        }
        if (isTest) {
          testCallers++;
          continue;
        }
        if (isReexportOnly) {
          onlyReexportRefs++;
          continue;
        }
        prodCallers++;
      }

      if (prodCallers === 0) {
        const line = lineOf(text, m.index ?? 0);
        const parts: string[] = [];
        if (testCallers > 0) parts.push(`called from ${testCallers} test files`);
        if (onlyReexportRefs > 0) parts.push(`referenced from ${onlyReexportRefs} re-export files`);
        const why = parts.length
          ? `no callers in production code — only ${parts.join(" and ")} (test/re-export not counted as callers)`
          : "no callers in production code (no test or re-export reference either)";
        seq++;
        findings.push({
          id: `test-only-module-${seq}`,
          kind: "test-only-module",
          severity: "high",
          file: rel,
          line,
          detail: `export ${name}`,
          why,
        });
      }
    }
  }

  return findings;
}

/* -------------------------------------------------------------------- */
/* Blind spot (b): client → missing route                              */
/* -------------------------------------------------------------------- */

interface ClientCall {
  file: string;
  line: number;
  rawPath: string;
  normalized: string;
}

interface ServerRoute {
  source: "next-route" | "openapi" | "simple-router";
  file: string;
  line: number;
  rawPath: string;
  normalized: string;
}

function normalizeApiPath(p: string): string {
  let out = p.split("?")[0].split("#")[0];
  out = out.replace(/\[[^\]]+\]/g, "*"); // Next dynamic segment
  out = out.replace(/:[A-Za-z_][\w]*/g, "*"); // :param
  out = out.replace(/\$\{[^}]*\}/g, "*"); // template interpolation
  out = out.replace(/\/+$/g, "");
  if (!out.startsWith("/")) out = "/" + out;
  return out;
}

const FETCH_CALL_RE = /fetch\s*\(\s*(`[^`]*`|"[^"]*"|'[^']*')/g;

function extractStringLiteral(raw: string): string {
  return raw.slice(1, -1);
}

/** Client `fetch("/api/...")` calls. Only strings STARTING with literal `/api/` are counted —
 * STARTING strings are counted — third-party/other service calls like
 * `${baseUrl}/api/...` (e.g. an OllamaClient/DiscordConnection) do NOT produce
 * false positives. */
export function findClientApiCalls(src: Map<string, string>): ClientCall[] {
  const calls: ClientCall[] = [];
  for (const [rel, rawText] of src) {
    if (isTestFile(rel)) continue;
    if (/(^|\/)app\/.*\/route\.(ts|js|tsx|jsx)$/.test(rel)) continue; // the server route file itself
    const text = stripAllComments(rawText);
    for (const m of text.matchAll(FETCH_CALL_RE)) {
      const lit = extractStringLiteral(m[1]);
      if (!lit.startsWith("/api/")) continue;
      calls.push({
        file: rel,
        line: lineOf(text, m.index ?? 0),
        rawPath: lit,
        normalized: normalizeApiPath(lit),
      });
    }
  }
  return calls;
}

function nextRouteSegmentsFromPath(relPath: string): string | null {
  const m = relPath.match(/(?:^|\/)app\/(.*?)\/route\.(?:ts|js|tsx|jsx)$/);
  if (!m) return null;
  const segs = m[1]
    .split("/")
    .filter((s) => s.length > 0)
    .filter((s) => !/^\([^)]*\)$/.test(s)); // skip route group (marketing)
  return "/" + segs.join("/");
}

/** Next `app/**\/route.ts` routes + simple router patterns
 * (`pathname === "/api/x"`, `router.get("/api/x", ...)`). */
export function findServerRoutes(src: Map<string, string>): ServerRoute[] {
  const routes: ServerRoute[] = [];

  for (const [rel] of src) {
    const nextPath = nextRouteSegmentsFromPath(rel);
    if (nextPath) {
      routes.push({
        source: "next-route",
        file: rel,
        line: 1,
        rawPath: nextPath,
        normalized: normalizeApiPath(nextPath),
      });
    }
  }

  const PATHNAME_EQ_RE = /\b(?:pathname|path|url)\s*===?\s*(`[^`]*`|"[^"]*"|'[^']*')/g;
  const METHOD_ROUTE_RE = /\b(?:router|app|server)\.(get|post|put|patch|delete|all|use)\s*\(\s*(`[^`]*`|"[^"]*"|'[^']*')/gi;

  for (const [rel, rawText] of src) {
    if (isTestFile(rel)) continue;
    const text = stripAllComments(rawText);
    for (const m of text.matchAll(PATHNAME_EQ_RE)) {
      const lit = extractStringLiteral(m[1]);
      if (!lit.startsWith("/api/")) continue;
      routes.push({
        source: "simple-router",
        file: rel,
        line: lineOf(text, m.index ?? 0),
        rawPath: lit,
        normalized: normalizeApiPath(lit),
      });
    }
    for (const m of text.matchAll(METHOD_ROUTE_RE)) {
      const lit = extractStringLiteral(m[2]);
      if (!lit.startsWith("/")) continue;
      routes.push({
        source: "simple-router",
        file: rel,
        line: lineOf(text, m.index ?? 0),
        rawPath: lit,
        normalized: normalizeApiPath(lit),
      });
    }
  }

  return routes;
}

/** `paths:` keys in `openapi.yaml`/`.yml`/`.json` files. Not
 * not a real YAML parser — recognizes only top-level `  /path/{id}:` lines
 * on a line-by-line basis. */
export function readOpenApiPaths(root: string): ServerRoute[] {
  const results: ServerRoute[] = [];
  const abs = path.resolve(root);

  function findOpenApiFiles(dir: string, acc: string[]): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name)) continue;
        findOpenApiFiles(full, acc);
      } else if (
        e.isFile() &&
        (/^openapi\.ya?ml$/i.test(e.name) || /^openapi\.json$/i.test(e.name))
      ) {
        acc.push(full);
      }
    }
  }

  const files: string[] = [];
  findOpenApiFiles(abs, files);

  for (const file of files) {
    const rel = path.relative(abs, file).split(path.sep).join("/");
    let text: string;
    try {
      text = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }

    if (/\.json$/i.test(file)) {
      try {
        const doc = JSON.parse(text) as { paths?: Record<string, unknown> };
        if (doc && typeof doc === "object" && doc.paths && typeof doc.paths === "object") {
          for (const p of Object.keys(doc.paths)) {
            results.push({ source: "openapi", file: rel, line: 1, rawPath: p, normalized: normalizeApiPath(p) });
          }
        }
      } catch {
        /* invalid JSON — skip */
      }
      continue;
    }

    const lines = text.split("\n");
    let inPaths = false;
    let pathsIndent = -1;
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const trimmed = ln.trim();
      if (/^paths\s*:\s*$/.test(trimmed) && !inPaths) {
        inPaths = true;
        pathsIndent = ln.length - ln.trimStart().length;
        continue;
      }
      if (!inPaths) continue;
      const indent = ln.length - ln.trimStart().length;
      if (trimmed.length === 0) continue;
      if (indent <= pathsIndent) {
        inPaths = false;
        continue;
      }
      const m = trimmed.match(/^(\/[^:]*):\s*$/);
      if (m && indent === pathsIndent + 2) {
        results.push({ source: "openapi", file: rel, line: i + 1, rawPath: m[1], normalized: normalizeApiPath(m[1]) });
      }
    }
  }

  return results;
}

function routeMatches(clientNormalized: string, serverNormalized: string): boolean {
  if (clientNormalized === serverNormalized) return true;
  const c = clientNormalized.split("/");
  const s = serverNormalized.split("/");
  if (c.length !== s.length) return false;
  for (let i = 0; i < c.length; i++) {
    if (s[i] === "*" || c[i] === "*") continue;
    if (c[i] !== s[i]) return false;
  }
  return true;
}

export interface ClientRouteAnalysis {
  orphanFindings: UnwiredFinding[];
  missingFromOpenApiFindings: UnwiredFinding[];
}

export function findClientRouteMismatches(root: string): ClientRouteAnalysis {
  const files = walkCodeFiles(root);
  const src = readAll(root, files);

  const clientCalls = findClientApiCalls(src);
  const codeRoutes = findServerRoutes(src);
  const openApiRoutes = readOpenApiPaths(root);
  const allServerRoutes = [...codeRoutes, ...openApiRoutes];
  const hasOpenApi = openApiRoutes.length > 0;

  const orphanFindings: UnwiredFinding[] = [];
  let seq = 0;
  for (const call of clientCalls) {
    const matched = allServerRoutes.some((r) => routeMatches(call.normalized, r.normalized));
    if (!matched) {
      seq++;
      orphanFindings.push({
        id: `client-route-orphan-${seq}`,
        kind: "client-route-orphan",
        severity: "high",
        file: call.file,
        line: call.line,
        detail: `fetch(${call.rawPath})`,
        why: `client calls "${call.normalized}" but no matching server route was found in Next routes/openapi/simple router`,
      });
    }
  }

  const missingFromOpenApiFindings: UnwiredFinding[] = [];
  if (hasOpenApi) {
    let seq2 = 0;
    for (const cr of codeRoutes) {
      const inOpenApi = openApiRoutes.some((r) => routeMatches(cr.normalized, r.normalized));
      if (!inOpenApi) {
        seq2++;
        missingFromOpenApiFindings.push({
          id: `route-missing-from-openapi-${seq2}`,
          kind: "route-missing-from-openapi",
          severity: "medium",
          file: cr.file,
          line: cr.line,
          detail: cr.rawPath,
          why: "route is defined in code but missing from openapi.yaml — unit tests may pass, but the OpenAPI validator in live may reject it",
        });
      }
    }
  }

  return { orphanFindings, missingFromOpenApiFindings };
}

export interface UnwiredDetectorResult {
  testOnlyModules: UnwiredFinding[];
  orphanRoutes: UnwiredFinding[];
  missingFromOpenApi: UnwiredFinding[];
  all: UnwiredFinding[];
}

/** The single entry point called by the Audit Engine. */
export function runUnwiredDetector(root: string): UnwiredDetectorResult {
  const testOnlyModules = findTestOnlyModules(root);
  const { orphanFindings, missingFromOpenApiFindings } = findClientRouteMismatches(root);
  return {
    testOnlyModules,
    orphanRoutes: orphanFindings,
    missingFromOpenApi: missingFromOpenApiFindings,
    all: [...testOnlyModules, ...orphanFindings, ...missingFromOpenApiFindings],
  };
}
