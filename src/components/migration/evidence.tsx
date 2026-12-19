"use client";

import type { ReactNode } from "react";
import type { MessageKey } from "@/i18n/dictionary";
import {
  UNKNOWN,
  type KnownOrUnknown,
  type MigrationEvidence,
} from "@/lib/migration/types";
import {
  evidenceLabel,
  evidenceWithLocation,
  formatNumber,
  isUnknownValue,
} from "./api";

export type TFn = (
  key: MessageKey,
  vars?: Record<string, string | number>,
) => string;

export function UnknownValue({
  value,
  unit,
  t,
}: {
  value: KnownOrUnknown<string | number | boolean>;
  unit?: string;
  t: TFn;
}) {
  if (isUnknownValue(value) || value === UNKNOWN) {
    return (
      <span
        data-provenance="unknown"
        className="inline-flex items-center border border-dashed border-sky/60 bg-sky/10 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.08em] text-sky uppercase"
      >
        {t("migration.unknown")}
      </span>
    );
  }
  if (typeof value === "number") {
    return (
      <span className="font-mono tabular-nums">
        {formatNumber(value)}
        {unit ? <span className="ms-1 text-dim">{unit}</span> : null}
      </span>
    );
  }
  if (typeof value === "boolean") {
    return <span className="font-mono">{value ? "true" : "false"}</span>;
  }
  return (
    <span className="font-mono">
      {value}
      {unit ? <span className="ms-1 text-dim">{unit}</span> : null}
    </span>
  );
}

export function ProvenanceBadge({
  kind,
  t,
}: {
  kind: "measured" | "estimated" | "unknown";
  t: TFn;
}) {
  const cls =
    kind === "measured"
      ? "border-grass/50 bg-grass/10 text-grass"
      : kind === "estimated"
        ? "border-amber/50 bg-amber/10 text-amber"
        : "border-sky/50 bg-sky/10 text-sky";
  const key =
    kind === "measured"
      ? "migration.measured"
      : kind === "estimated"
        ? "migration.estimated"
        : "migration.unknown";
  return (
    <span
      data-provenance={kind}
      className={`inline-flex items-center border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.1em] uppercase ${cls}`}
    >
      {kind === "measured" ? "✓ " : kind === "estimated" ? "~ " : "? "}
      {t(key)}
    </span>
  );
}

export function ProvenanceValue({
  value,
  provenance,
  unit,
  t,
}: {
  value: KnownOrUnknown<string | number | boolean>;
  provenance: "measured" | "estimated";
  unit?: string;
  t: TFn;
}) {
  const unknown = isUnknownValue(value) || value === UNKNOWN;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <UnknownValue value={value} unit={unit} t={t} />
      <ProvenanceBadge kind={unknown ? "unknown" : provenance} t={t} />
    </span>
  );
}

export function EvidenceButtons({
  evidence,
  t,
  onInspect,
  max = 4,
}: {
  evidence: MigrationEvidence[];
  t: TFn;
  onInspect?: (id: string) => void;
  max?: number;
}) {
  if (!evidence || evidence.length === 0) return null;
  const shown = evidence.slice(0, max);
  const rest = evidence.length - shown.length;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {shown.map((item, index) => {
        const label = evidenceLabel(item);
        const content = (
          <>
            <span className="text-amber">◆</span>
            <span className="max-w-[190px] truncate">{label}</span>
          </>
        );
        return onInspect ? (
          <button
            key={`${item.id}-${index}`}
            type="button"
            onClick={() => onInspect(item.id)}
            title={`${t("migration.evidence")}: ${evidenceWithLocation(item).join(" · ") || item.note}`}
            aria-label={`${t("migration.evidence")}: ${label}`}
            className="inline-flex items-center gap-1 border border-line bg-void/60 px-1.5 py-0.5 font-mono text-[9.5px] text-mut transition-colors hover:border-amber/60 hover:text-amber"
          >
            {content}
          </button>
        ) : (
          <span
            key={`${item.id}-${index}`}
            className="inline-flex items-center gap-1 border border-line bg-void/60 px-1.5 py-0.5 font-mono text-[9.5px] text-mut"
          >
            {content}
          </span>
        );
      })}
      {rest > 0 && (
        <span className="font-mono text-[9.5px] text-dim">+{rest}</span>
      )}
    </span>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="font-display text-[20px] font-bold tracking-[0.01em] text-ink">
          {title}
        </h3>
        <p className="mt-1 max-w-3xl font-mono text-[11px] leading-relaxed text-mut">
          {subtitle}
        </p>
      </div>
      {right ? <div className="flex flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

export function Card({
  title,
  right,
  children,
  className = "",
}: {
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`border border-line bg-panel2/40 p-3.5 ${className}`}>
      {title || right ? (
        <div className="mb-2 flex items-center justify-between gap-2">
          {title ? (
            <div className="font-mono text-[10px] font-semibold tracking-[0.12em] text-dim uppercase">
              {title}
            </div>
          ) : (
            <span />
          )}
          {right}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function EmptyLine({ text }: { text: string }) {
  return (
    <div className="border border-dashed border-line px-3 py-4 text-center font-mono text-[11px] text-dim">
      {text}
    </div>
  );
}

export function KeyValue({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="font-mono text-[10px] tracking-[0.08em] text-dim uppercase">
        {label}
      </span>
      <span className="text-[11.5px] text-ink">{children}</span>
    </div>
  );
}
