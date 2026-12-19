export type TrustSignal = {
  id: string;
  label: string;
  weight: number;
  doneKeys: string[];
  impactNote: string;
  doneNote: string;
  before: string;
  after: string;
  reasons: string[];
};

export type TrustInputTask = {
  auditKey: string;
  targets: string;
  status: string;
};

export type TrustInputItem = {
  key: string;
  completeness: number;
};

export const RELEASE_TRUST_SIGNALS: TrustSignal[] = [
  {
    id: "readme",
    label: "README",
    weight: 18,
    doneKeys: ["readme"],
    impactNote: "Completes the first-run experience.",
    doneNote: "README is now sufficient for first-run setup.",
    before: "40 min (README missing)",
    after: "3 min first success",
    reasons: ["Time-to-first-success", "Setup steps", "Self-serve onboarding"],
  },
  {
    id: "api-docs",
    label: "API Docs",
    weight: 12,
    doneKeys: ["api-docs", "docs-api"],
    impactNote: "Removes uncertainty from endpoint integration.",
    doneNote: "The API surface is now readable for customer integration.",
    before: "24 undocumented endpoints",
    after: "Endpoint list ready",
    reasons: ["Endpoint list", "Request/response contract", "Integration friction"],
  },
  {
    id: "examples",
    label: "API Examples",
    weight: 15,
    doneKeys: ["docs-examples"],
    impactNote: "Provides a copy-paste starting point.",
    doneNote: "First working example added.",
    before: "no example JSON",
    after: "copy-paste example",
    reasons: ["Copy-paste example", "Time-to-first-success", "SDK onboarding"],
  },
  {
    id: "docker",
    label: "Docker",
    weight: 15,
    doneKeys: ["docker"],
    impactNote: "Makes the product runnable with a single command.",
    doneNote: "Customers can now run the product with a single command.",
    before: "no healthcheck",
    after: "production image",
    reasons: ["Single-command run", "Healthcheck", "Production parity"],
  },
  {
    id: "benchmark",
    label: "Benchmark",
    weight: 8,
    doneKeys: ["benchmark-report"],
    impactNote: "Makes the performance claim measurable.",
    doneNote: "The benchmark report became a trust signal.",
    before: "no measurements",
    after: "report available",
    reasons: ["Latency visibility", "Regression guard", "Capacity confidence"],
  },
  {
    id: "release-notes",
    label: "Release Notes",
    weight: 12,
    doneKeys: ["release-notes", "changelog"],
    impactNote: "Clearly explains to customers what changed.",
    doneNote: "Release changes can now be explained to customers.",
    before: "no change history",
    after: "release notes + changelog",
    reasons: ["Change visibility", "Upgrade confidence", "Support handoff"],
  },
  {
    id: "security",
    label: "Security",
    weight: 10,
    doneKeys: ["security-md"],
    impactNote: "Clarifies security expectations and the disclosure path.",
    doneNote: "The security policy is now ready for customer review.",
    before: "disclosure unclear",
    after: "SECURITY.md ready",
    reasons: ["Disclosure policy", "Risk reduction", "Enterprise review"],
  },
  {
    id: "guides",
    label: "Guides",
    weight: 5,
    doneKeys: ["docs-guides"],
    impactNote: "Lets customers proceed without help.",
    doneNote: "How-to guides increased self-serve usage.",
    before: "no how-to",
    after: "guides ready",
    reasons: ["Self-serve support", "Troubleshooting", "Adoption speed"],
  },
  {
    id: "tests",
    label: "Tests",
    weight: 5,
    doneKeys: ["unit-tests", "integration-tests", "edge-cases"],
    impactNote: "Catches bugs before they reach customers at release time.",
    doneNote: "Test risk was closed before reaching customers.",
    before: "edge case risk",
    after: "test confidence",
    reasons: ["Regression safety", "Edge-case coverage", "Release confidence"],
  },
];

export function buildDoneKeys(items: TrustInputItem[], tasks: TrustInputTask[]) {
  const done = new Set<string>();

  for (const task of tasks) {
    if (task.status !== "done") continue;
    const keys = (task.targets || task.auditKey)
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    for (const key of keys) done.add(key);
  }

  for (const item of items) {
    if (item.completeness >= 100) done.add(item.key);
  }

  return done;
}

export function computeReleaseTrust(doneKeys: Set<string>, shipped = false) {
  if (shipped) return 100;
  return Math.min(
    100,
    RELEASE_TRUST_SIGNALS.filter((signal) =>
      signal.doneKeys.every((key) => doneKeys.has(key)),
    ).reduce((sum, signal) => sum + signal.weight, 0),
  );
}

export function computeReleaseTrustFromState({
  items,
  tasks,
  shipped = false,
}: {
  items: TrustInputItem[];
  tasks: TrustInputTask[];
  shipped?: boolean;
}) {
  const doneKeys = buildDoneKeys(items, tasks);
  return {
    score: computeReleaseTrust(doneKeys, shipped),
    doneKeys,
    completedSignals: RELEASE_TRUST_SIGNALS.filter((signal) =>
      signal.doneKeys.every((key) => doneKeys.has(key)),
    ),
    openSignals: RELEASE_TRUST_SIGNALS.filter(
      (signal) => !signal.doneKeys.every((key) => doneKeys.has(key)),
    ),
  };
}

export function impactedSignalsForTargets(targets: string[], previousDoneKeys: Set<string>) {
  const next = new Set(previousDoneKeys);
  for (const target of targets) next.add(target);

  return RELEASE_TRUST_SIGNALS.filter((signal) => {
    const wasDone = signal.doneKeys.every((key) => previousDoneKeys.has(key));
    const nowDone = signal.doneKeys.every((key) => next.has(key));
    return !wasDone && nowDone;
  });
}
