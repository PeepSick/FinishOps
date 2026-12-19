"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { ScanFile } from "@/lib/scan-types";
import { IconDoc } from "./icons";
import { useI18n } from "@/i18n/client";

type FileNode = ScanFile & { kind: "file"; name: string; chip: string };
type DirNode = {
  kind: "dir";
  name: string;
  path: string;
  children: (FileNode | DirNode)[];
  present: number;
  total: number;
  missing: number;
  pct: number;
};

const ROOT_FILES = new Set(["README.md", "CHANGELOG.md", "CONTRIBUTING.md", "SECURITY.md"]);

function chipFor(file: ScanFile) {
  if (!file.present) return "missing";
  const todo = file.issues.filter((issue) => issue.kind === "todo").length;
  if (todo) return `${todo} TODO`;
  const placeholder = file.issues.find((issue) => issue.kind === "placeholder");
  if (placeholder) return placeholder.note;
  return file.completeness >= 90 ? "present" : `${file.completeness}%"`;
}

function buildTree(files: ScanFile[]): DirNode {
  const root: DirNode = { kind: "dir", name: "docs", path: "docs", children: [], present: 0, total: 0, missing: 0, pct: 0 };
  const dirs = new Map<string, DirNode>([["docs", root]]);

  const ensureDir = (dirPath: string) => {
    if (dirs.has(dirPath)) return dirs.get(dirPath)!;
    const parentPath = dirPath.includes("/") ? dirPath.slice(0, dirPath.lastIndexOf("/")) : "docs";
    const parent = ensureDir(parentPath);
    const node: DirNode = { kind: "dir", name: dirPath.split("/").pop()!, path: dirPath, children: [], present: 0, total: 0, missing: 0, pct: 0 };
    parent.children.push(node);
    dirs.set(dirPath, node);
    return node;
  };

  for (const file of files) {
    const isDoc = file.path.startsWith("docs/") || ROOT_FILES.has(file.path);
    if (!isDoc) continue;
    const parts = file.path.split("/");
    const parent = parts.length === 1 ? root : ensureDir(parts.slice(0, -1).join("/"));
    parent.children.push({
      kind: "file",
      name: parts.at(-1) ?? file.path,
      ...file,
      chip: chipFor(file),
    });
  }

  const calculate = (node: DirNode): { present: number; total: number; missing: number; sum: number } => {
    let present = 0;
    let total = 0;
    let missing = 0;
    let sum = 0;
    for (const child of node.children) {
      if (child.kind === "file") {
        total += 1;
        present += child.present ? 1 : 0;
        missing += child.present ? 0 : 1;
        sum += child.present ? child.completeness : 0;
      } else {
        const result = calculate(child);
        total += result.total;
        present += result.present;
        missing += result.missing;
        sum += result.sum;
      }
    }
    node.total = total;
    node.present = present;
    node.missing = missing;
    node.pct = total ? Math.round(sum / total) : 0;
    return { present, total, missing, sum };
  };
  calculate(root);

  const sort = (node: DirNode) => {
    node.children.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "dir" ? -1 : 1));
    node.children.forEach((child) => { if (child.kind === "dir") sort(child); });
  };
  sort(root);
  return root;
}

function Bar({ pct, missing }: { pct: number; missing: boolean }) {
  return (
    <span className="relative block h-1 w-14 overflow-hidden border border-line bg-[#0a0f16]">
      <span className={`absolute inset-y-0 left-0 ${missing ? "bg-ember" : pct >= 90 ? "bg-grass" : "bg-amber"}`} style={{ width: `${Math.max(4, missing ? 100 : pct)}%` }} />
    </span>
  );
}

function FileRow({ file, depth }: { file: FileNode; depth: number }) {
  const missing = !file.present;
  return (
    <div className={`flex items-center gap-2 py-[5px] pr-3 text-[12px] ${missing ? "text-ember/90" : file.completeness >= 90 ? "text-mut" : "text-amber/90"}`} style={{ paddingLeft: 16 + depth * 18 }}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${missing ? "bg-ember" : file.completeness >= 90 ? "bg-grass" : "bg-amber"}`} />
      <span className="truncate font-mono">{file.name}</span>
      <span className={`ml-1 hidden truncate font-mono text-[9.5px] sm:inline ${missing ? "text-ember/80" : "text-dim"}`}>— {file.chip}</span>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {missing ? <span className="font-mono text-[9px] font-bold tracking-[0.12em] text-ember uppercase">missing</span> : <><span className={`font-mono text-[10px] font-bold ${file.completeness >= 90 ? "text-grass" : "text-amber"}`}>{file.completeness}%</span><Bar pct={file.completeness} missing={false} /></>}
      </span>
    </div>
  );
}

function DirRow({ dir, depth, open, onToggle }: { dir: DirNode; depth: number; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className="flex w-full items-center gap-2 py-[6px] pr-3 text-left text-[12.5px] transition-colors hover:bg-panel2/60" style={{ paddingLeft: 16 + depth * 18 }}>
      <span className={`text-mut transition-transform ${open ? "rotate-90" : ""}`}>▶</span>
      <span className="truncate font-mono font-semibold"><span className="mr-1 text-amber">📁</span>{dir.name}/</span>
      <span className="ml-2 hidden font-mono text-[9.5px] tracking-[0.08em] text-dim uppercase sm:inline">{dir.present}/{dir.total} present{dir.missing ? ` · ${dir.missing} missing` : ""}</span>
      <span className="ml-auto flex items-center gap-2"><span className={`font-mono text-[10px] font-bold ${dir.pct >= 90 ? "text-grass" : dir.pct > 0 ? "text-amber" : "text-ember"}`}>{dir.pct}%</span><Bar pct={dir.pct} missing={dir.missing === dir.total} /></span>
    </button>
  );
}

function renderNode(node: DirNode, depth: number, open: Set<string>, toggle: (path: string) => void): ReactNode {
  const expanded = depth === 0 || open.has(node.path);
  return <div key={node.path}>{depth > 0 && <DirRow dir={node} depth={depth} open={expanded} onToggle={() => toggle(node.path)} />}{expanded && node.children.map((child) => child.kind === "file" ? <FileRow key={child.path} file={child} depth={depth + 1} /> : renderNode(child, depth + 1, open, toggle))}</div>;
}

export function DocsTreePanel({ files, onJumpQueue }: { files: ScanFile[]; onJumpQueue: () => void }) {
  const { t } = useI18n();
  const root = useMemo(() => buildTree(files), [files]);
  const [open, setOpen] = useState<Set<string>>(() => new Set(["docs/adr", "docs/rfc", "docs/spec", "docs/api", "docs/guides", "docs/examples"]));
  const toggle = (path: string) => setOpen((current) => { const next = new Set(current); if (next.has(path)) next.delete(path); else next.add(path); return next; });

  return (
    <div className="flex h-full min-h-[320px] flex-col">
      <div className="flex items-center gap-2 border-b border-line bg-panel2/50 px-4 py-2.5"><IconDoc size={12} className="text-amber" /><span className="font-mono text-[10.5px] tracking-[0.12em] text-mut uppercase">{t("docstree.title")}</span><span className="ml-auto font-mono text-[10px] text-ember uppercase">{root.missing} missing</span></div>
      <div className="flex-1 overflow-y-auto">
        <div className="flex items-center gap-2 border-b border-line bg-panel2/40 py-2 pr-3" style={{ paddingLeft: 14 }}><span className="font-mono text-[12.5px] font-bold text-ink"><span className="mr-1 text-amber">📁</span>docs/</span><span className="ml-2 font-mono text-[9.5px] tracking-[0.08em] text-dim uppercase">{root.present}/{root.total} present</span><span className="ml-auto flex items-center gap-2"><span className="font-mono text-[10px] font-bold text-amber">{root.pct}%</span><Bar pct={root.pct} missing={root.missing === root.total} /></span></div>
        {root.children.map((child) => child.kind === "file" ? <FileRow key={child.path} file={child} depth={0} /> : renderNode(child, 0, open, toggle))}
      </div>
      <div className="flex items-center gap-2 border-t border-line bg-panel2/50 px-4 py-2.5 font-mono text-[10.5px] text-dim"><span><span className="text-grass">●</span> present <span className="text-amber">●</span> partial <span className="text-ember">●</span> missing</span><button onClick={onJumpQueue} className="ml-auto tracking-[0.08em] text-amber uppercase hover:underline">{t("docstree.jump")}</button></div>
    </div>
  );
}
