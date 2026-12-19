"use client";

import type { Snapshot } from "@/lib/types";
import {
  IconCheck,
  IconCross,
  IconLock,
  IconShip,
  IconTag,
  IconUnlock,
} from "./icons";
import { useI18n } from "@/i18n/client";

export function ReleasePanel({
  snap,
  cutting,
  onCut,
}: {
  snap: Snapshot;
  cutting: boolean;
  onCut: () => void;
}) {
  const { t, intl } = useI18n();
  const latest = snap.releases[0];
  const openTasks = snap.tasks.filter((t) => t.status !== "done");
  const missingDod = snap.dod.filter((d) => !d.done);

  /* ------------------------------------------------ shipped -------- */
  if (latest) {
    return (
      <div className="px-5 py-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 border border-grass/60 bg-grass/10 px-3 py-1.5 font-mono text-sm font-bold text-grass">
            <IconTag size={14} />
            {latest.tag}
          </span>
          <span className="font-display text-lg font-bold tracking-[0.02em]">
            {latest.headline}
          </span>
          <span className="stamp-in ml-auto rotate-[-8deg] border-2 border-grass px-2.5 py-1 font-display text-xs font-bold tracking-[0.2em] text-grass uppercase">
            Shipped
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
              Release Notes
            </div>
            <pre className="max-h-56 overflow-y-auto border border-line bg-[#0a0f16] p-3 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-mut">
              {latest.notes}
            </pre>
          </div>
          <div>
            <div className="mb-1.5 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
              CHANGELOG.md
            </div>
            <pre className="max-h-56 overflow-y-auto border border-line bg-[#0a0f16] p-3 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-mut">
              {latest.changelog}
            </pre>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-3 font-mono text-[10px] tracking-[0.1em] text-dim uppercase">
          <span className="flex items-center gap-1.5">
            <IconCheck size={11} className="text-grass" /> local artifact {latest.tag}
          </span>
          <span className="flex items-center gap-1.5">
            <IconCheck size={11} className="text-grass" /> GitHub Release
          </span>
          <span className="flex items-center gap-1.5">
            <IconCheck size={11} className="text-grass" /> version bump
          </span>
          <span className="ml-auto text-mut">
            {new Date(latest.createdAt).toLocaleString(intl)}
          </span>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------ unlocked ------- */
  if (snap.ready) {
    return (
      <div className="flex flex-col items-center px-6 py-10 text-center">
        <span className="mb-4 flex h-14 w-14 items-center justify-center border border-grass/60 bg-grass/10 text-grass">
          <IconUnlock size={26} />
        </span>
        <h3 className="font-display text-2xl font-bold tracking-[0.02em]">
          {t("release.unlockedTitle")}
        </h3>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-mut">
          {t("release.unlockedBody")}
        </p>
        <button
          onClick={onCut}
          disabled={cutting}
          className="btn-ops btn-ops-green mt-6 !px-6 !py-3 !text-[12px]"
        >
          <IconShip size={14} />
          {cutting ? t("release.shipping") : "SHIP v1.0.0"}
        </button>
        <span className="mt-3 font-mono text-[10px] tracking-[0.14em] text-dim uppercase">
          generate_release() · prepare_v1()
        </span>
      </div>
    );
  }

  /* ------------------------------------------------ locked --------- */
  return (
    <div className="px-5 py-5">
      <div className="flex items-start gap-4">
        <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center border border-amber/50 bg-amber/10 text-amber">
          <IconLock size={22} />
        </span>
        <div>
          <h3 className="font-display text-lg font-bold tracking-[0.02em]">
            {t("release.lockedTitle")}
          </h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-mut">
            {t("release.lockedCore")}{" "}
            <span className="text-amber">{t("release.lockedRule")}</span>{" "}
            {t("release.lockedAfter")}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="border border-line bg-panel2/40 p-3">
          <div className="mb-2 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
            {t("release.blocked")}
          </div>
          <ul className="flex flex-col gap-1.5">
            {missingDod.map((d) => (
              <li
                key={d.key}
                className="flex items-center gap-2 font-mono text-[11px] text-ember"
              >
                <IconCross size={11} /> {d.label} — {d.note}
              </li>
            ))}
          </ul>
        </div>
        <div className="border border-line bg-panel2/40 p-3">
          <div className="mb-2 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
            {t("release.outputs")}
          </div>
          <ul className="flex flex-col gap-1.5 font-mono text-[11px] text-mut">
            {[
              "VERSION → 1.0.0",
              "RELEASE_MANIFEST.json",
              "Release Notes",
              "CHANGELOG.md",
              "Version bump (semver)",
            ].map((x) => (
              <li key={x} className="flex items-center gap-2">
                <span className="h-1 w-1 bg-amber" /> {x}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-3 font-mono text-[10px] tracking-[0.1em] text-dim uppercase">
        {t("release.unlockAfter", { count: openTasks.length })}
      </div>
    </div>
  );
}
