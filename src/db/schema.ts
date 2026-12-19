import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  /**
   * Owner of the project. NULL = legacy single-tenant (self-host) record.
   * In the hosted version, each user sees only their own rows.
   */
  userId: integer("user_id").references(() => users.id),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  repo: text("repo").notNull(),
  tagline: text("tagline"),
  openDebt: integer("open_debt").notNull().default(0),
  auditedAt: timestamp("audited_at"),
  shippedAt: timestamp("shipped_at"),
}, (t) => [
  // Slug is unique only within its owner: two users can use the same package name.
  uniqueIndex("projects_user_slug_unique").on(t.userId, t.slug),
]);

export const auditItems = pgTable(
  "audit_items",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id),
    key: text("key").notNull(),
    label: text("label").notNull(),
    category: text("category").notNull(),
    status: text("status").notNull(), // present | partial | missing | done
    completeness: integer("completeness").notNull().default(0),
    detail: text("detail"),
  },
  (t) => [uniqueIndex("audit_project_key").on(t.projectId, t.key)],
);

export const tasks = pgTable(
  "tasks",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id),
    title: text("title").notNull(),
    priority: text("priority").notNull(), // critical | high | medium | low
    category: text("category").notNull(),
    auditKey: text("audit_key").notNull(),
    targets: text("targets").notNull().default(""),
    debt: integer("debt").notNull().default(1),
    status: text("status").notNull().default("queued"), // queued | done
    order: integer("sort_order").notNull().default(0),
    doneAt: timestamp("done_at"),
  },
  (t) => [uniqueIndex("task_project_audit_key").on(t.projectId, t.auditKey)],
);

export const debtRecords = pgTable("debt_records", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  sprint: integer("sprint").notNull(),
  value: integer("value").notNull(),
});

export const releases = pgTable("releases", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  version: text("version").notNull(),
  tag: text("tag").notNull(),
  headline: text("headline"),
  notes: text("notes").notNull(),
  changelog: text("changelog").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const denials = pgTable("denials", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  request: text("request").notNull(),
  quote: text("quote").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    /**
     * The user who requested the job. The worker runs the job in this user's
     * workspace (see src/lib/workspace.ts). NULL = self-host/single tenant.
     */
    userId: integer("user_id").references(() => users.id),
    type: text("type").notNull(), // scan | security_review | benchmark
    status: text("status").notNull().default("pending"),
    // pending | processing | completed | failed
    input: jsonb("input").notNull().default({}),
    output: jsonb("output"),
    logs: jsonb("logs").notNull().default([]),
    error: text("error"),
    workerId: text("worker_id"),
    retryCount: integer("retry_count").notNull().default(0),
    maxRetries: integer("max_retries").notNull().default(2),
    startedAt: timestamp("started_at"),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
);

export const securityReviews = pgTable("security_reviews", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  reviewId: text("review_id").notNull().unique(),
  mode: text("mode").notNull(), // quick | standard | deep
  reviewers: text("reviewers").notNull(), // comma-separated reviewer names
  startedAt: timestamp("started_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
  overallScore: integer("overall_score").notNull().default(100),
  findingCount: integer("finding_count").notNull().default(0),
  criticalCount: integer("critical_count").notNull().default(0),
  highCount: integer("high_count").notNull().default(0),
  mediumCount: integer("medium_count").notNull().default(0),
  lowCount: integer("low_count").notNull().default(0),
});

export const securityFindings = pgTable(
  "security_findings",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id),
    reviewId: text("review_id")
      .notNull()
      .references(() => securityReviews.reviewId),
    findingId: text("finding_id").notNull(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    severity: text("severity").notNull(), // critical | high | medium | low | info
    status: text("status").notNull().default("new"), // new | likely | confirmed | uncertain | false_positive | resolved | accepted_risk
    confidence: integer("confidence").notNull().default(50),
    file: text("file").notNull(),
    lineStart: integer("line_start"),
    lineEnd: integer("line_end"),
    description: text("description").notNull(),
    impact: text("impact").notNull(),
    evidence: text("evidence"),
    reportedBy: text("reported_by").notNull(), // comma-separated reviewer names
    verifiedBy: text("verified_by").notNull().default(""),
    relatedFindings: text("related_findings").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    resolvedBy: text("resolved_by"),
    resolvedAt: timestamp("resolved_at"),
    resolutionReason: text("resolution_reason"),
  },
  (t) => [uniqueIndex("security_finding_id").on(t.projectId, t.findingId)],
);

export const securityReviewerRuns = pgTable("security_reviewer_runs", {
  id: serial("id").primaryKey(),
  reviewId: text("review_id")
    .notNull()
    .references(() => securityReviews.reviewId),
  reviewer: text("reviewer").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull(), // enabled | disabled | unavailable | running | completed | failed
  findingCount: integer("finding_count").notNull().default(0),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
  error: text("error"),
  adapter: text("adapter").notNull(), // "claude" | "codex" | "gemini"
  adapterVersion: text("adapter_version"),
  model: text("model"),
  modelProvider: text("model_provider"),
  sessionId: text("session_id"),
  provenance: jsonb("provenance"),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  /** Registration email (optional; may be empty on self-host). */
  email: text("email").unique(),
  /**
   * User plan (hosted SaaS — P0-2).
   * free | pro | team — updated by the Stripe webhook (P0-3);
   * on self-host it usually stays 'free' and the tier comes from FINISHOPS_LICENSE.
   */
  plan: text("plan").notNull().default("free"),
  planExpiresAt: timestamp("plan_expires_at"),
  /** Stripe customer ID (P0-3). Unique; may be empty. */
  stripeCustomerId: text("stripe_customer_id"),
  /** Last known Stripe subscription ID (cleared on cancellation). */
  stripeSubscriptionId: text("stripe_subscription_id"),
  /** Stripe subscription status: active | trialing | past_due | canceled | ... */
  subscriptionStatus: text("subscription_status"),
  /**
   * Session version: increments when the password changes, invalidating all of
   * that user's old cookies (the way to revoke a signed token).
   */
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("users_stripe_customer_id_unique").on(t.stripeCustomerId)]);

/**
 * Record of Verification Engine (separate, independent HTTP system — see
 * src/lib/verification-client.ts) calls. `securityVerifications` (below) was
 * deliberately not reused: that table holds one security finding's confirmation
 * by one reviewer (verifier/result: confirmed|likely|...), a completely
 * different domain (security review flow), and it is not read anywhere anyway
 * (see docs/VERIFICATION-ENGINE.md "Reality check" — "the securityVerifications
 * table is written but never read"). Moving an existing, already-unwired table
 * into a new integration would just pass on that debt; the VE response (a
 * contract-compliant VerificationResult + Evidence[], one run for the whole repo)
 * is stored here in its own shape.
 */
export const verificationRuns = pgTable("verification_runs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  verificationResultId: text("verification_result_id").notNull(),
  missionId: text("mission_id").notNull(),
  requirementId: text("requirement_id").notNull(),
  status: text("status").notNull(), // pending | running | passed | failed | repairing (contract VerificationStatus) — if VE is unreachable, "failed" with error populated
  repoPath: text("repo_path").notNull(),
  scannedFileCount: integer("scanned_file_count").notNull().default(0),
  contractVersion: text("contract_version"),
  evidence: jsonb("evidence").notNull().default([]), // Evidence[] (contract)
  findings: jsonb("findings").notNull().default([]), // VE's own detail layer (Finding[])
  error: text("error"), // VE unreachable / timeout / contract mismatch — never silently ignored
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const securityVerifications = pgTable("security_verifications", {
  id: serial("id").primaryKey(),
  findingId: text("finding_id").notNull(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  verifier: text("verifier").notNull(),
  result: text("result").notNull(), // confirmed | likely | uncertain | false_positive
  explanation: text("explanation").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});
