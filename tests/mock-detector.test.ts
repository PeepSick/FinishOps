import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import os from "node:os";

/**
 * tools/mock-detector.mjs is run as a real child process (CLI contract
 * tested: stdout JSON, exit code). Fixtures are written to a fresh os.tmpdir()
 * directory for each test; nothing is written to a real project directory.
 *
 * Two directions for every detector: POSITIVE (must catch) and NEGATIVE (must not give a false alarm).
 */
const SCRIPT = path.resolve(__dirname, "../tools/mock-detector.mjs");

let dir: string;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "mock-detector-test-"));
});
afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

async function write(rel: string, content: string) {
  const full = path.join(dir, rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, content, "utf8");
}

type Finding = { severity: string; kind: string; file: string; line: number; detail: string };
type Report = { scanned: number; checked: number; entries: number; summary: Record<string, number>; notes: string[]; findings: Finding[]; byKind?: Record<string, number> };

function run(args: string[] = []) {
  const r = spawnSync(process.execPath, [SCRIPT, dir, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
function scan(args: string[] = []): Report {
  const r = run(["--json", "--all", ...args]);
  expect(r.err).toBe("");
  return JSON.parse(r.out) as Report;
}
const kinds = (rep: Report, kind: string, file?: string) =>
  rep.findings.filter((f) => f.kind === kind && (!file || f.file === file));

/** package.json + src/index.tsx (entry point) imports everything → no orphan file noise. */
async function app(files: Record<string, string>) {
  await write("package.json", JSON.stringify({ name: "fx", main: "src/index.tsx", dependencies: { react: "*" } }));
  const names = Object.keys(files);
  for (const [rel, c] of Object.entries(files)) await write(rel, c);
  const imports = names
    .filter((n) => n.startsWith("src/") && n !== "src/index.tsx")
    .map((n, i) => `import * as m${i} from "./${n.slice(4).replace(/\.[mc]?[jt]sx?$/, "")}";`)
    .join("\n");
  const uses = names.filter((n) => n.startsWith("src/") && n !== "src/index.tsx").map((_, i) => `console.log(m${i});`).join("\n");
  await write("src/index.tsx", `${imports}\n${uses}\n`);
}

describe("CLI contract", () => {
  it("--help exits 0 and prints usage", () => {
    const r = run(["--help"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("--strict");
  });

  it("invalid --min exits 2", () => {
    const r = run(["--min=cok"]);
    expect(r.code).toBe(2);
  });

  it("clean project: no findings, --strict exit 0", async () => {
    await app({ "src/a.ts": "export function topla(a: number, b: number) { return a + b }\nconsole.log(topla(1, 2))\n" });
    const rep = scan();
    expect(rep.findings.filter((f) => f.severity === "yuksek")).toEqual([]);
    expect(run(["--strict"]).code).toBe(0);
  });

  it("--strict exits 1 when there are high findings, exits 0 without strict", async () => {
    await app({ "src/a.tsx": "export const A = () => <button>Save</button>;\n" });
    expect(run(["--strict"]).code).toBe(1);
    expect(run().code).toBe(0);
  });

  it("does NOT MODIFY files (read-only)", async () => {
    await app({ "src/a.tsx": "export const A = () => <button>X</button>;\n", "src/b.ts": "export function f() { return [] }\n" });
    const hash = async () => {
      const h = crypto.createHash("sha256");
      for (const f of (await fs.readdir(path.join(dir, "src"))).sort()) h.update(await fs.readFile(path.join(dir, "src", f)));
      h.update(await fs.readFile(path.join(dir, "package.json")));
      return h.digest("hex");
    };
    const before = await hash();
    run(["--json"]);
    run(["--md"]);
    run([]);
    expect(await hash()).toBe(before);
    expect((await fs.readdir(dir)).sort()).toEqual(["package.json", "src"]);
  });

  it("produces --md and plain-text output", async () => {
    await app({ "src/a.tsx": "export const A = () => <button>Save</button>;\n" });
    expect(run(["--md"]).out).toContain("# mock-detector raporu");
    expect(run().out).toContain("ISLEVSIZ DUGME");
  });

  it("large output is NOT TRUNCATED in a pipe (process.exit must not leave stdout unfinished)", async () => {
    const lines: string[] = [];
    for (let i = 0; i < 3000; i++) lines.push(`export function stub${i}() { return [] }`);
    await app({ "src/big.ts": lines.join("\n") + "\n" });
    // execFileSync: stdout pipe — kesilirse JSON.parse patlar
    const out = execFileSync(process.execPath, [SCRIPT, dir, "--json", "--all"], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    const rep = JSON.parse(out) as Report;
    expect(rep.findings.length).toBeGreaterThanOrEqual(3000);
  });

  it("CRLF files give the same result", async () => {
    await app({ "src/a.tsx": "export const A = () => (\r\n  <button>Save</button>\r\n);\r\n" });
    const f = kinds(scan(), "islevsiz-dugme");
    expect(f).toHaveLength(1);
    expect(f[0].line).toBe(2);
  });
});

describe("islevsiz-dugme / olu-form / olu-link", () => {
  it("catches a button without onClick", async () => {
    await app({ "src/a.tsx": 'export const A = () => <button className="x">Save</button>;\n' });
    expect(kinds(scan(), "islevsiz-dugme")).toHaveLength(1);
  });

  it("no false alarm: onClick, type=submit, inside form, asChild, spread, href", async () => {
    await app({
      "src/a.tsx": `
export const A = () => (
  <div>
    <button onClick={() => doIt()}>a</button>
    <button type="submit">b</button>
    <form onSubmit={go}><button>c</button></form>
    <DialogTrigger asChild><button>d</button></DialogTrigger>
    <button {...props}>e</button>
    <Link href="/x"><button>f</button></Link>
    <button type="button" onClick={go}>g</button>
  </div>
);
function doIt() { return fetch("/x") }
function go() { return fetch("/y") }
`,
    });
    expect(kinds(scan(), "islevsiz-dugme")).toEqual([]);
  });

  it("catches type=button without onClick; also catches type=button inside a form", async () => {
    await app({ "src/a.tsx": 'export const A = () => <form onSubmit={s}><button type="button">x</button></form>;\nfunction s(){return fetch("/a")}\n' });
    expect(kinds(scan(), "islevsiz-dugme")).toHaveLength(1);
  });

  it("catches <form> without onSubmit/action; does not catch one with onSubmit", async () => {
    await app({
      "src/a.tsx": 'export const A = () => <form><input /></form>;\n',
      "src/b.tsx": 'export const B = () => <form onSubmit={go}><input /></form>;\nfunction go(){return fetch("/b")}\n',
      "src/c.tsx": 'export const C = () => <form action="/x"><input /></form>;\n',
    });
    const f = kinds(scan(), "olu-form");
    expect(f.map((x) => x.file)).toEqual(["src/a.tsx"]);
  });

  it('href="#" is a dead link; a real href or a link with onClick is not', async () => {
    await app({
      "src/a.tsx": 'export const A = () => <div><a href="#">x</a><a href="/ok">y</a><a href="#" onClick={go}>z</a></div>;\nfunction go(){return fetch("/g")}\n',
    });
    const f = kinds(scan(), "olu-link");
    expect(f).toHaveLength(1);
  });

  it("<button> inside a string/comment is not treated as JSX", async () => {
    await app({
      "src/a.tsx": 'export const A = () => <div>{"<button>x</button>"}</div>;\n// <button>comment</button>\n/* <form></form> */\n',
    });
    const rep = scan();
    expect(kinds(rep, "islevsiz-dugme")).toEqual([]);
    expect(kinds(rep, "olu-form")).toEqual([]);
  });
});

describe("bos-handler", () => {
  it("catches empty, console.log and 'coming soon' handlers", async () => {
    await app({
      "src/a.tsx": `
export const A = () => (
  <div>
    <button onClick={() => {}}>1</button>
    <button onClick={() => console.log("x")}>2</button>
    <button onClick={() => alert("Coming soon")}>3</button>
    <button onClick={undefined}>4</button>
    <button onClick={function () {}}>5</button>
  </div>
);`,
    });
    expect(kinds(scan(), "bos-handler").length).toBe(5);
  });

  it("does not catch a handler that does real work", async () => {
    await app({
      "src/a.tsx": `
export const A = () => (
  <div>
    <button onClick={() => save()}>1</button>
    <button onClick={() => { setOpen(true); }}>2</button>
    <button onClick={handle}>3</button>
    <form onSubmit={(e) => { e.preventDefault(); save(); }}>x</form>
  </div>
);
function save() { return fetch("/s") }
function handle() { return fetch("/h") }
function setOpen(_: boolean) { return fetch("/o") }
`,
    });
    expect(kinds(scan(), "bos-handler")).toEqual([]);
  });

  it("catches onSubmit when it only calls preventDefault", async () => {
    await app({ "src/a.tsx": "export const A = () => <form onSubmit={(e) => { e.preventDefault(); }}>x</form>;\n" });
    expect(kinds(scan(), "bos-handler")).toHaveLength(1);
  });
});

describe("bos-govde", () => {
  it("constant-returning / empty / not-implemented / log-only functions", async () => {
    await app({
      "src/a.ts": `
export function getUsers() { return [] }
export const getCount = () => 0;
export async function save() { return { success: true } }
export function later() { throw new Error("not implemented") }
export function onlyLog(x: number) { console.log(x) }
export const empty = async (): Promise<void> => {};
export class Svc {
  list(): string[] { return [] }
}
`,
    });
    const names = kinds(scan(), "bos-govde").map((f) => f.detail.split("(")[0]);
    for (const n of ["getUsers", "getCount", "save", "later", "onlyLog", "empty", "list"]) expect(names).toContain(n);
  });

  it("does not catch functions with real logic", async () => {
    await app({
      "src/a.ts": `
export function sum(a: number, b: number) { return a + b }
export function cond(x: number) { if (x > 1) { return [] } return [x] }
export const get = () => fetch("/x");
export const pick = (o: { a: number }) => o.a;
export function loud(x: number) { console.log(x); return x * 2 }
export function ident<T>(x: T): T { return x }
`,
    });
    expect(kinds(scan(), "bos-govde")).toEqual([]);
  });

  it("control-flow keywords (if/for/while) are not treated as methods", async () => {
    await app({ "src/a.ts": "export function f(x: number[]) {\n  for (const a of x) { if (a) { continue } }\n  while (x.length) { x.pop() }\n  return x\n}\n" });
    expect(kinds(scan(), "bos-govde")).toEqual([]);
  });
});

describe("yutulan-hata", () => {
  it("catch {} is high, catch { return [] } is medium, log-only is low", async () => {
    await app({
      "src/a.ts": `
export async function a() { try { await fetch("/x") } catch {} }
export async function b() { try { return await fetch("/x") } catch (e) { return [] } }
export async function c() { try { await fetch("/x") } catch (e) { console.error(e) } }
export function d() { return fetch("/x").catch(() => {}) }
export function e() { return fetch("/x").catch(console.error) }
`,
    });
    const rep = scan();
    const sev = kinds(rep, "yutulan-hata").map((f) => f.severity).sort();
    expect(sev).toEqual(["dusuk", "dusuk", "orta", "yuksek", "yuksek"]);
  });

  it("a catch that rethrows / handles the error is not caught", async () => {
    await app({
      "src/a.ts": `
export async function a() { try { await fetch("/x") } catch (e) { throw e } }
export async function b() { try { await fetch("/x") } catch (e) { report(e); return null } }
export function r(_: unknown) { return fetch("/r") }
function report(e: unknown) { return r(e) }
`,
    });
    expect(kinds(scan(), "yutulan-hata")).toEqual([]);
  });

  it("'catch {}' inside strings and comments is not caught", async () => {
    await app({ "src/a.ts": 'export const s = "try {} catch {}";\n// catch {}\n/* catch (e) {} */\nexport const t = `catch {}`;\n' });
    expect(kinds(scan(), "yutulan-hata")).toEqual([]);
  });
});

describe("sahte-veri-ekrani / donmus-state / sabit-veri", () => {
  it("dashboard with no data source and hardcoded numbers", async () => {
    await app({
      "src/Dash.tsx": `
export function Stats() {
  return <div><span>Total Users</span><b>0</b><span>Total Downloads</span><b>0</b></div>;
}`,
    });
    expect(kinds(scan(), "sahte-veri-ekrani")).toHaveLength(1);
  });

  it("a dashboard using fetch/hook is not caught", async () => {
    await app({
      "src/Dash.tsx": `
export function Stats() {
  const d = useQuery("x");
  return <div><span>Total Users</span><b>{d}</b><b>0</b><b>0</b></div>;
}
declare function useQuery(k: string): number;`,
    });
    expect(kinds(scan(), "sahte-veri-ekrani")).toEqual([]);
  });

  it("state whose setter is never called", async () => {
    await app({
      "src/a.tsx": `
import { useState } from "react";
export function A() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  return <div onClick={() => setOpen(true)}>{items.length}{String(open)}</div>;
}`,
    });
    const f = kinds(scan(), "donmus-state");
    expect(f).toHaveLength(1);
    expect(f[0].detail).toContain("items");
    expect(f[0].severity).toBe("yuksek");
  });

  it("handwritten record array (mock-named is high, data-named is medium); nav/config list is not caught", async () => {
    await app({
      "src/a.ts": `
export const mockUsers = [{ id: 1 }, { id: 2 }, { id: 3 }];
export const users = [{ id: 1 }, { id: 2 }, { id: 3 }];
export const navItems = [{ id: 1 }, { id: 2 }, { id: 3 }];
export const tiny = [{ id: 1 }];
`,
    });
    const f = kinds(scan(), "sabit-veri");
    expect(f.map((x) => x.detail.split(" ")[0]).sort()).toEqual(["mockUsers", "users"]);
    expect(f.find((x) => x.detail.startsWith("mockUsers"))!.severity).toBe("yuksek");
  });
});

describe("sahte-davranis / mock-import / susturulmus-uyari", () => {
  it("simulated delay with setTimeout; except retry/backoff context", async () => {
    await app({
      "src/a.ts": `
export const fakeApi = () => new Promise((resolve) => setTimeout(resolve, 500));
export const filler1 = 1;
// x/*----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------*/
export const backoffWait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
`,
    });
    expect(kinds(scan(), "sahte-davranis")).toHaveLength(1);
  });

  it("catches Math.random producing data, not for id/uuid/jitter", async () => {
    await app({
      "src/a.ts": `
export const v = () => Math.random() * 100;
export const id = () => Math.random().toString(36).slice(2);
export const jitter = () => Math.random() * 10;
`,
    });
    expect(kinds(scan(), "sahte-davranis")).toHaveLength(1);
  });

  it("high if production code imports mock/faker; medium if conditioned on DEV", async () => {
    await app({
      "src/a.ts": 'import { faker } from "@faker-js/faker";\nexport const n = () => faker.name.firstName();\n',
      "src/b.ts": 'import mock from "./mocks/data";\nexport const x = mock;\n',
      "src/mocks/data.ts": "export default [1, 2, 3];\n",
    });
    const f = kinds(scan(), "mock-import");
    expect(f.length).toBeGreaterThanOrEqual(2);
    expect(f.every((x) => x.severity === "yuksek")).toBe(true);
  });

  it("void x and eslint no-unused-vars / @ts-nocheck suppressions", async () => {
    await app({
      "src/a.ts": `// @ts-nocheck
import { helper } from "./h";
void helper;
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const unused = 1;
`,
      "src/h.ts": "export function helper() { return fetch('/h') }\n",
    });
    expect(kinds(scan(), "susturulmus-uyari").length).toBeGreaterThanOrEqual(3);
  });
});

describe("yetim-dosya / olu-ihracat / kullanilmayan-import", () => {
  it("component imported nowhere is high, module is medium", async () => {
    await app({ "src/used.ts": "export const u = 1;\n" });
    await write("src/Orphan.tsx", "export const Orphan = () => <div>x</div>;\n");
    await write("src/lonely.ts", "export const lonely = fetch('/l');\n");
    const rep = scan();
    const f = kinds(rep, "yetim-dosya");
    expect(f.find((x) => x.file === "src/Orphan.tsx")?.severity).toBe("yuksek");
    expect(f.find((x) => x.file === "src/lonely.ts")?.severity).toBe("orta");
    expect(f.find((x) => x.file === "src/used.ts")).toBeUndefined();
  });

  it("module imported only by tests: medium with a 'tests only' note", async () => {
    await app({ "src/used.ts": "export const u = 1;\n" });
    await write("src/onlytest.ts", "export const t = fetch('/t');\n");
    await write("tests/onlytest.test.ts", 'import { t } from "../src/onlytest";\nconsole.log(t);\n');
    const f = kinds(scan(), "yetim-dosya", "src/onlytest.ts");
    expect(f).toHaveLength(1);
    expect(f[0].detail).toContain("sadece testlerden");
  });

  it("a file imported via tsconfig paths (@/...) is not considered orphan", async () => {
    await write("package.json", JSON.stringify({ name: "fx", main: "src/index.ts" }));
    await write("tsconfig.json", JSON.stringify({ compilerOptions: { baseUrl: ".", paths: { "@/*": ["src/*"] } } }));
    await write("src/index.ts", 'import { z } from "@/lib/z";\nconsole.log(z);\n');
    await write("src/lib/z.ts", "export const z = fetch('/z');\n");
    expect(kinds(scan(), "yetim-dosya")).toEqual([]);
  });

  it("exported function used nowhere is high; a used one is not", async () => {
    await app({
      "src/lib.ts": "export function used() { return fetch('/u') }\nexport function dead() { return fetch('/d') }\n",
      "src/main.ts": 'import { used } from "./lib";\nconsole.log(used());\n',
    });
    const f = kinds(scan(), "olu-ihracat", "src/lib.ts");
    expect(f.map((x) => x.detail.split("(")[0])).toEqual(["dead"]);
  });

  it("imported but unused symbol", async () => {
    await app({
      "src/lib.ts": "export function alpha() { return fetch('/a') }\n",
      "src/main.ts": 'import { alpha } from "./lib";\nexport const x = 1;\n',
    });
    expect(kinds(scan(), "kullanilmayan-import")).toHaveLength(1);
  });

  it("drops a warning note when there is no entry point", async () => {
    await write("src/x.ts", "export const x = 1;\n");
    const rep = scan();
    expect(rep.notes.join(" ")).toContain("Giris noktasi");
  });
});

describe("oksuz-uc / eksik-env", () => {
  it("Next route'u: istek atan yoksa orta; atan varsa yakalanmaz", async () => {
    await write("package.json", JSON.stringify({ name: "fx", dependencies: { next: "*", react: "*" } }));
    await write("app/api/foo/route.ts", "export async function GET() { return Response.json({ a: 1 }) }\n");
    await write("app/api/bar/route.ts", "export async function GET() { return Response.json({ a: 2 }) }\n");
    await write("app/page.tsx", 'export default function P() { fetch("/api/bar"); return <div /> }\n');
    const f = kinds(scan(), "oksuz-uc");
    expect(f.map((x) => x.file)).toEqual(["app/api/foo/route.ts"]);
  });

  it("dynamic segment [id] matches a template literal", async () => {
    await write("package.json", JSON.stringify({ name: "fx", dependencies: { next: "*", react: "*" } }));
    await write("app/api/items/[id]/route.ts", "export async function GET() { return Response.json({}) }\n");
    await write("app/page.tsx", "export default function P(){ const id = 1; fetch(`/api/items/${id}`); return <div /> }\n");
    expect(kinds(scan(), "oksuz-uc")).toEqual([]);
  });

  it("external endpoints like webhook/cron are not marked", async () => {
    await write("package.json", JSON.stringify({ name: "fx", dependencies: { next: "*", react: "*" } }));
    await write("app/api/stripe/webhook/route.ts", "export async function POST() { return Response.json({}) }\n");
    await write("app/page.tsx", "export default function P(){ return <div /> }\n");
    expect(kinds(scan(), "oksuz-uc")).toEqual([]);
  });

  it("undefined env is caught; defined and builtin are not; fallback is noted", async () => {
    await app({
      "src/a.ts": 'export const a = process.env.API_KEY;\nexport const b = process.env.DEFINED;\nexport const c = process.env.NODE_ENV;\nexport const d = process.env.URL_X || "http://x";\n',
    });
    await write(".env.example", "DEFINED=1\n");
    const f = kinds(scan(), "eksik-env");
    const names = f.map((x) => x.detail.split(" ")[0]).sort();
    expect(names).toEqual(["API_KEY", "URL_X"]);
    expect(f.find((x) => x.detail.startsWith("URL_X"))!.detail).toContain("sessizce");
  });

  it("single summary finding when .env is missing", async () => {
    await app({ "src/a.ts": "export const a = process.env.A1 + process.env.B1;\n" });
    const f = kinds(scan(), "eksik-env");
    expect(f).toHaveLength(1);
    expect(f[0].detail).toContain("A1");
  });
});

describe("markers, sample data, suppression, test files", () => {
  it("TODO / mock comment / mock-named symbol / lorem ipsum", async () => {
    await app({
      "src/a.ts": `// TODO: wire it
// temporary workaround
export const mockThing = 1;
export const t = "lorem ipsum dolor";
`,
    });
    const rep = scan();
    expect(kinds(rep, "yarim-is")).toHaveLength(1);
    expect(kinds(rep, "mock-isareti").length).toBeGreaterThanOrEqual(2);
    expect(kinds(rep, "ornek-veri")).toHaveLength(1);
  });

  it("placeholder= attribute is not counted as a mock marker", async () => {
    await app({ "src/a.tsx": 'export const A = () => <input placeholder="name" onChange={go} />;\nfunction go(){return fetch("/g")}\n' });
    expect(kinds(scan(), "mock-isareti")).toEqual([]);
  });

  it("// mock-detector-ignore skips the line", async () => {
    await app({ "src/a.tsx": "// mock-detector-ignore\nexport const A = () => <button>x</button>;\n" });
    expect(kinds(scan(), "islevsiz-dugme")).toEqual([]);
  });

  it("// mock-detector-ignore-file skips the whole file", async () => {
    await app({ "src/a.tsx": "// mock-detector-ignore-file\nexport const A = () => <button>x</button>;\nexport function f() { return [] }\n" });
    expect(scan().findings.filter((f) => f.file === "src/a.tsx")).toEqual([]);
  });

  it(".mockdetectorignore glob excludes the file", async () => {
    await app({ "src/legacy/a.tsx": "export const A = () => <button>x</button>;\n" });
    await write(".mockdetectorignore", "# comment\nsrc/legacy\n");
    expect(scan().findings.filter((f) => f.file.startsWith("src/legacy"))).toEqual([]);
  });

  it("test files are not scanned; scanned with --include-tests", async () => {
    await app({ "src/ok.ts": "export const ok = 1;\n" });
    await write("src/a.test.tsx", "export const T = () => <button>x</button>;\n");
    expect(kinds(scan(), "islevsiz-dugme")).toEqual([]);
    expect(kinds(scan(["--include-tests"]), "islevsiz-dugme")).toHaveLength(1);
  });

  it("--min=yuksek filters out medium/low; --only filters by kind", async () => {
    await app({ "src/a.tsx": '// TODO x\nexport const A = () => <button>x</button>;\n' });
    const hi = scan(["--min=yuksek"]);
    expect(hi.findings.every((f) => f.severity === "yuksek")).toBe(true);
    const only = scan(["--only=yarim-is"]);
    expect(only.findings.every((f) => f.kind === "yarim-is")).toBe(true);
    expect(only.findings.length).toBe(1);
  });

  it("a file with the tool's own marker (mock-detector:self) is not scanned", async () => {
    await app({ "src/a.tsx": "// mock-detector" + ":self\nexport const A = () => <button>x</button>;\n" });
    expect(scan().findings.filter((f) => f.file === "src/a.tsx")).toEqual([]);
  });

  it("node_modules, dist and .git are not scanned; files over 1MB are skipped", async () => {
    await app({ "src/ok.ts": "export const ok = 1;\n" });
    await write("node_modules/x/a.tsx", "export const A = () => <button>x</button>;\n");
    await write("dist/a.tsx", "export const A = () => <button>x</button>;\n");
    await write("src/huge.ts", "export const h = [" + "1,".repeat(600_000) + "];\n");
    const rep = scan();
    expect(rep.findings.filter((f) => f.file.startsWith("node_modules") || f.file.startsWith("dist"))).toEqual([]);
    expect(rep.findings.filter((f) => f.file === "src/huge.ts")).toEqual([]);
  });
});

describe("lexer resilience (malformed input must not crash)", () => {
  it("does not crash on an unclosed string/template/comment/brace", async () => {
    await app({
      "src/a.ts": 'export const a = "unclosed\nexport function f( {\n/* open comment\n',
      "src/b.tsx": "export const B = () => <div onClick={() => {\n",
      "src/c.ts": "export const c = `template ${ \n",
    });
    const r = run(["--json"]);
    expect(r.code).toBe(0);
    expect(r.err).toBe("");
    JSON.parse(r.out);
  });

  it("/ and quotes inside a regex literal do not break following code", async () => {
    await app({
      "src/a.ts": `
export const re = /["'\`]\\/x/g;
export const q = "ok";
export function real() { try { return fetch("/x") } catch {} }
`,
    });
    expect(kinds(scan(), "yutulan-hata")).toHaveLength(1);
  });

  it("catch inside a template literal expression ${...} is caught; the text part is not", async () => {
    await app({
      "src/a.ts": "export const s = `text catch {} ${(() => { try { return 1 } catch {} })()} end`;\n",
    });
    expect(kinds(scan(), "yutulan-hata")).toHaveLength(1);
  });

  it("empty directory and directory with no code do not crash", () => {
    const r = run(["--json"]);
    expect(r.code).toBe(0);
    expect((JSON.parse(r.out) as Report).findings).toEqual([]);
  });

  it("non-existent directory: empty report without crashing (current behavior locked in)", () => {
    const r = spawnSync(process.execPath, [SCRIPT, path.join(dir, "yok"), "--json"], { encoding: "utf8" });
    expect(r.status).toBe(0);
    expect((JSON.parse(r.stdout) as Report).scanned).toBe(0);
  });
});

describe("false alarms found in real projects (regression)", () => {
  it("void promise.then(...) chain is NOT a suppressed warning; standalone `void x;` is still caught", async () => {
    await app({
      "src/a.ts": `
declare const client: { status(): Promise<void> };
export function chain() {
  void client
    .status()
    .then(() => 1)
}
export function plainVoid(unusedThing: number) {
  void unusedThing
}
`,
    });
    const f = kinds(scan(), "susturulmus-uyari");
    expect(f).toHaveLength(1);
    expect(f[0].detail).toContain("unusedThing");
  });

  it("an import used in a void chain is not considered 'unused'", async () => {
    await app({
      "src/lib.ts": `export const bridgeClient = { send() { return Promise.resolve(1) } };\n`,
      "src/main.ts": `import { bridgeClient } from "./lib";\nvoid bridgeClient\n  .send()\n  .then(() => 1);\n`,
    });
    expect(kinds(scan(), "kullanilmayan-import")).toEqual([]);
  });

  it("Vite: root-absolute script src in html resolves against the package root", async () => {
    await write("package.json", JSON.stringify({ name: "fx" }));
    await write("sub/index.html", `<html><body><script type="module" src="/src/sub/main.tsx"></script></body></html>`);
    await write("src/sub/main.tsx", `import { App } from "./App";\nconsole.log(App);\n`);
    await write("src/sub/App.tsx", `export const App = () => <div onClick={go}>x</div>;\nfunction go() { return fetch("/g") }\n`);
    expect(kinds(scan(), "yetim-dosya")).toEqual([]);
  });

  it("the name seed alone is not counted as 'mock' (high); mockRows is counted", async () => {
    await app({
      "src/a.ts": `
export const DEFAULT_SEEDS = [{ id: 1 }, { id: 2 }, { id: 3 }];
export const mockRows = [{ id: 1 }, { id: 2 }, { id: 3 }];
`,
    });
    const f = kinds(scan(), "sabit-veri");
    expect(f.find((x) => x.detail.startsWith("DEFAULT_SEEDS"))?.severity).toBe("orta");
    expect(f.find((x) => x.detail.startsWith("mockRows"))?.severity).toBe("yuksek");
  });
});

describe("baseline / SARIF / byKind / fingerprint (v2.1)", () => {
  it("every finding carries a stable id (fingerprint); the id does not change when the line shifts", async () => {
    await app({ "src/a.tsx": 'export const A = () => <button>X</button>;\n' });
    const first = scan().findings.find((f) => f.kind === "islevsiz-dugme") as (Finding & { id?: string });
    expect(first.id).toMatch(/^[0-9a-f]{16}$/);
    // add a comment to the same file -> line shifts, id must stay the same
    await write("src/a.tsx", '\n\n\nexport const A = () => <button>X</button>;\n');
    const second = scan().findings.find((f) => f.kind === "islevsiz-dugme") as (Finding & { id?: string });
    expect(second.id).toBe(first.id);
  });

  it("--write-baseline accepts current findings; --strict now exits 0", async () => {
    await app({ "src/a.tsx": 'export const A = () => <button>X</button>;\n' });
    expect(run(["--strict"]).code).toBe(1);
    const w = run(["--write-baseline"]);
    expect(w.code).toBe(0);
    expect(w.out).toContain("Baseline yazildi");
    // automatically reads .mockdetector-baseline.json in the root
    expect(run(["--strict"]).code).toBe(0);
    const rep = scan();
    expect(rep.findings.filter((f) => f.kind === "islevsiz-dugme")).toEqual([]);
    expect(rep.summary.acknowledged).toBe(1);
  });

  it("a NEW high finding after the baseline makes --strict red again", async () => {
    await app({ "src/a.tsx": 'export const A = () => <button>X</button>;\n' });
    run(["--write-baseline"]);
    expect(run(["--strict"]).code).toBe(0);
    await write("src/b.tsx", 'export const B = () => <button>Y</button>;\n');
    expect(run(["--strict"]).code).toBe(1);
  });

  it("--baseline=FILE uses a baseline in a different file", async () => {
    await app({ "src/a.tsx": 'export const A = () => <button>X</button>;\n' });
    const custom = path.join(dir, "my-baseline.json");
    await fs.writeFile(custom, JSON.stringify({ ids: [] }), "utf8");
    expect(run(["--strict", "--baseline=" + custom]).code).toBe(1);
    // an empty baseline accepts nothing; then fill and retry
    run(["--write-baseline"]);
    expect(run(["--strict"]).code).toBe(0);
  });

  it("--sarif=FILE gecerli SARIF 2.1.0 yazar (ruleId, level, fingerprint, konum)", async () => {
    await app({ "src/a.tsx": 'export const A = () => <button>X</button>;\n' });
    const sarifFile = path.join(dir, "out", "results.sarif");
    const r = run(["--json", "--sarif=" + sarifFile]);
    expect(r.code).toBe(0);
    const sarif = JSON.parse(await fs.readFile(sarifFile, "utf8"));
    expect(sarif.version).toBe("2.1.0");
    expect(sarif.runs[0].tool.driver.name).toBe("mock-detector");
    const res = sarif.runs[0].results;
    expect(res.length).toBeGreaterThan(0);
    const hit = res.find((x: { ruleId: string }) => x.ruleId === "islevsiz-dugme");
    expect(hit.level).toBe("error");
    expect(hit.locations[0].physicalLocation.artifactLocation.uri).toBe("src/a.tsx");
    expect(hit.partialFingerprints["mock-detector/v1"]).toMatch(/^[0-9a-f]{16}$/);
    // SARIF yazmak JSON ciktisini bozmaz
    expect(JSON.parse(r.out).findings.length).toBeGreaterThan(0);
  });

  it("--summary adds a byKind breakdown to JSON", async () => {
    await app({ "src/a.tsx": 'export const A = () => <button>X</button>;\n' });
    const r = run(["--json", "--summary"]);
    const rep = JSON.parse(r.out);
    expect(rep.byKind["islevsiz-dugme"]).toBe(1);
  });
});

describe("calibration regressions (noise reduction + fake behavior detection)", () => {
  it("mock-detector product name / integration IDs and negative comments are not mock markers", async () => {
    await app({
      "src/lib/mock-detector.ts": `// mock-detector runner
// not a mock list; no hardcoded credentials here
export function mockDetectorScript() { return fetch("/x") }
export function parseMockReport() { return fetch("/y") }
export const mockThing = 1;
`,
    });
    const f = kinds(scan(), "mock-isareti");
    expect(f).toHaveLength(1);
    expect(f[0].detail.startsWith("mockThing")).toBe(true);
  });

  it("an export used in the same file is not counted as 'tests only'", async () => {
    await app({
      "src/report.ts": `export function escapeHtml(s: string) { return s.replace(/</g, "&lt;") }
export function renderReportHtml(s: string) { return escapeHtml(s) }
export function onlyTest() { return 1 }
`,
      "tests/report.test.ts": 'import { onlyTest } from "../src/report";\nconsole.log(onlyTest());\n',
    });
    const f = kinds(scan(), "olu-ihracat", "src/report.ts");
    expect(f.some((x) => x.detail.startsWith("escapeHtml"))).toBe(false);
    expect(f.some((x) => x.detail.startsWith("onlyTest"))).toBe(true);
  });

  it("i18n/console message key array is not counted as a hardcoded data screen", async () => {
    await app({
      "src/Console.tsx": `const BOOT_MESSAGE_KEYS = [
  { level: "cmd", key: "console.boot.line1" },
  { level: "info", key: "console.boot.line2" },
  { level: "warn", key: "console.boot.line3" },
  { level: "done", key: "console.boot.line5" },
];
export const X = () => <div>{BOOT_MESSAGE_KEYS.length}</div>;
`,
    });
    expect(kinds(scan(), "sabit-veri")).toEqual([]);
  });

  it("commented documented variables in .env.example are not counted as missing-env", async () => {
    await app({
      "src/a.ts": "export const a = process.env.GITLAB_TOKEN;\nexport const b = process.env.FINISHOPS_LOCAL_ROOTS;\n",
    });
    await write(".env.example", "# GITLAB_TOKEN=glpat-xxx\n# FINISHOPS_LOCAL_ROOTS=/home/me/projects\n");
    expect(kinds(scan(), "eksik-env")).toEqual([]);
  });

  it("optional req.json and library fs tolerance catches are filtered out; a silent route swallow stays high", async () => {
    await app({
      "src/a.ts": `export async function readBody(req: Request) {
  let b: unknown = {};
  try { b = await req.json(); } catch {}
  return b;
}
export async function readOptional(file: string) {
  try { return await fs.readFile(file, "utf8"); } catch {}
  return null;
}
export function real() { try { fetch("/x"); } catch {} }
`,
      "src/app/api/x/route.ts": `import { promises as fs } from "node:fs";
export async function GET() {
  try { await fs.readFile("/x"); } catch {}
  return Response.json({});
}
`,
    });
    const y = kinds(scan(), "yutulan-hata");
    expect(y.filter((x) => x.file === "src/a.ts").map((x) => x.severity)).toEqual(["yuksek"]);
    expect(y.filter((x) => x.file === "src/app/api/x/route.ts").map((x) => x.severity)).toEqual(["yuksek"]);
  });

  it("hardcoded pass list + 'complete' after setTimeout is caught as high fake behavior", async () => {
    await app({
      "src/fake.ts": `export async function runReview() {
  const checks = [
    { name: "Dependencies", status: "pass" },
    { name: "Secrets", status: "pass" },
    { name: "Auth", status: "pass" },
  ];
  for (const c of checks) console.log(c.name);
  await new Promise((r) => setTimeout(r, 500));
  console.log("Security review complete");
}
`,
    });
    const f = kinds(scan(), "sahte-davranis");
    expect(f.some((x) => x.severity === "yuksek" && /sabit 'pass'/.test(x.detail))).toBe(true);
    expect(f.some((x) => x.severity === "yuksek" && /tamamlandi/.test(x.detail))).toBe(true);
  });

  it("CLI log helpers are not counted as bos-govde; an ordinary log-only function is still caught", async () => {
    await app({
      "src/log.ts": `export const log = {
  info: (m: string) => console.log(m),
  success: (m: string) => console.log(m),
  warn: (m: string) => console.log(m),
};
export function onlyLog(m: string) { console.log(m) }
`,
    });
    const names = kinds(scan(), "bos-govde").map((x) => x.detail.split("(")[0]);
    expect(names).not.toContain("info");
    expect(names).not.toContain("success");
    expect(names).not.toContain("warn");
    expect(names).toContain("onlyLog");
  });
});

describe("context-based accuracy (best-effort, public API, harness, env)", () => {
  it("yutulan-hata: cleanup and tolerance catches are filtered out; data/HTTP/file write errors stay high", async () => {
    await app({
      "src/cleanup.ts": `export function cleanup(fs: any, conn: any, dir: string) {
  try { fs.rmdirSync(dir); } catch { /* not empty, or already gone */ }
  try { conn.terminate(); } catch { /* already closed */ }
  const x = fs.readFileSync("/tmp/x");
  try { JSON.parse(x); } catch { /* optional */ }
  return conn.close().catch(() => undefined);
}
export function handled(p: Promise<void>) {
  const promise = p;
  promise.catch(() => undefined);
  return promise;
}
`,
      "src/real.ts": `export async function save(db: any, res: any) {
  try { await db.save({ x: 1 }); } catch {}
  try { await fetch("https://example.com"); } catch { /* ignore */ }
  await res.writeFile("/tmp/a", "x").catch(() => {});
}
`,
      "scripts/check-catch.mjs": `export async function check() { try { await fetch("/x"); } catch {} }\n`,
    });
    const y = kinds(scan(), "yutulan-hata");
    expect(y.filter((x) => x.file === "src/cleanup.ts")).toEqual([]);
    const realHigh = y.filter((x) => x.file === "src/real.ts" && x.severity === "yuksek");
    expect(realHigh).toHaveLength(3);
    const harness = y.filter((x) => x.file === "scripts/check-catch.mjs");
    expect(harness.every((x) => x.severity !== "yuksek")).toBe(true);
  });

  it("susturulmus-uyari: a deliberate void marker is not high", async () => {
    await app({ "src/a.ts": "export function f(x: number) {\n  void x;\n  return fetch('/x');\n}\n" });
    const f = kinds(scan(), "susturulmus-uyari").filter((x) => x.detail.includes("void x"));
    expect(f).toHaveLength(1);
    expect(f[0].severity).toBe("dusuk");
  });

  it("bos-govde: harness stubs are not high; a production auth stub is high + security note", async () => {
    await app({
      "scripts/check-auth.mjs": `export const options = {
  isOperatorAuthorized: () => true,
  authorizeLocalAgent: () => ({ success: true }),
};
`,
      "src/auth.ts": `export const options = {
  isOperatorAuthorized: () => true,
  authorizeLocalAgent: () => ({ success: true }),
};
`,
    });
    const f = kinds(scan(), "bos-govde");
    const harness = f.filter((x) => x.file.startsWith("scripts/"));
    expect(harness.length).toBeGreaterThan(0);
    expect(harness.every((x) => x.severity === "dusuk")).toBe(true);
    const prod = f.filter((x) => x.file === "src/auth.ts");
    expect(prod.length).toBeGreaterThanOrEqual(2);
    expect(prod.every((x) => x.severity === "yuksek")).toBe(true);
    expect(prod.some((x) => x.detail.includes("g\u00fcvenlik a\u00e7\u0131s\u0131"))).toBe(true);
  });

  it("olu-ihracat: package public API / barrel exports are not dead; a real dead export in an internal file is medium", async () => {
    await write("src/index.ts", `import { liveUsed } from "../../packages/pkg/src/internal.js";\nconsole.log(liveUsed());\n`);
    await write("packages/pkg/package.json", JSON.stringify({
      name: "@fx/pkg", main: "./dist/index.js", exports: { ".": { import: "./dist/index.js" } },
    }));
    await write("packages/pkg/src/index.ts", `export * from "./public.js";\n`);
    await write("packages/pkg/src/public.ts", `export function apiFn() { return fetch("/api"); }\n`);
    await write("packages/pkg/src/internal.ts", `export function liveUsed() { return fetch("/live"); }\nexport function deadExported() { return fetch("/dead"); }\n`);
    const f = kinds(scan(), "olu-ihracat");
    expect(f.some((x) => x.file === "packages/pkg/src/public.ts")).toBe(false);
    const dead = f.find((x) => x.file === "packages/pkg/src/internal.ts" && x.detail.startsWith("deadExported"));
    expect(dead?.severity).toBe("orta");
  });

  it("mock-isareti: product name/negative comments are filtered out; mock in a comment is low, a production symbol is medium, a harness ID is low", async () => {
    await app({
      "src/a.ts": `// mock-detector integration comment
// not a mock list
// mock data used only for the preview
export const mockThing = 1;
`,
      "scripts/check-mock.mjs": "export const fakeNode = () => 1;\n",
    });
    const f = kinds(scan(), "mock-isareti");
    const src = f.filter((x) => x.file === "src/a.ts");
    expect(src.some((x) => x.detail.includes("mock-detector"))).toBe(false);
    expect(src.some((x) => x.detail.includes("not a mock"))).toBe(false);
    expect(src.find((x) => x.detail.startsWith("mockThing"))?.severity).toBe("orta");
    expect(src.find((x) => x.detail.includes("mock data"))?.severity).toBe("dusuk");
    const harness = f.filter((x) => x.file === "scripts/check-mock.mjs");
    expect(harness.length).toBeGreaterThan(0);
    expect(harness.every((x) => x.severity === "dusuk")).toBe(true);
  });

  it("eksik-env: process.env.ProgramFiles is not misread as 'P'; a defined variable is not a problem", async () => {
    await app({
      "src/a.ts": "export const pf = process.env.ProgramFiles;\nexport const custom = process.env.MY_CUSTOM_ENV;\n",
    });
    await write(".env.example", "MY_CUSTOM_ENV=1\n");
    expect(kinds(scan(), "eksik-env")).toEqual([]);
  });

  it("sahte-davranis: sleep/backoff helpers and harness waiting are not noise", async () => {
    await app({
      "src/delay.ts": `const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function backoffWait(ms: number) { return new Promise<void>((r) => setTimeout(r, ms)); }
export async function go() { await sleep(10); return fetch("/x"); }
`,
      "scripts/check-wait.mjs": `const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function run() { await sleep(50); }
`,
    });
    const f = kinds(scan(), "sahte-davranis").filter((x) => x.file === "src/delay.ts" || x.file === "scripts/check-wait.mjs");
    expect(f).toEqual([]);
  });
});
