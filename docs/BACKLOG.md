# FinishOps Backlog (post-1.1.0)

Items recorded during the final release audit that are **not fixed in the 1.1.0
release candidate**. The feature freeze stays in effect; these are deferred to a
later patch/minor release. Security and migration details are also documented in
[docs/SECURITY-AUDIT.md](SECURITY-AUDIT.md) and
[docs/migration-advisor.md](migration-advisor.md#post-release-known-limitations-release-audit-5th-round-backlog).

## Migration Advisor — release audit 5th round

| ID | Priority | Area | Current behavior | Planned fix |
| --- | --- | --- | --- | --- |
| MA-B1 | Medium | Decisive sentence negation (`intelligence.ts`, `NEGATIVE_DECISION_BEFORE`) | `We rejected SQLite because multi-tenant isolation is required.` is treated as a negative decision; the post-`because` requirement is swallowed and the result stays conservative (`STAY`). | Apply negation only to the object of `rejected` / `excluded` / `decided against`; treat `because` / `since` / `as` as a clause boundary. Add regression tests for positive requirements after a rejected alternative. |
| MA-B2 | Medium | YAML comment parsed as Markdown heading (`intelligence.ts`) | YAML comments such as `# Excluded paths ...` or `# Not needed in dev, required in prod` open a scope section and suppress requirement signals for the rest of the YAML file. | Track Markdown heading scope only in `.md` / `.txt` files; ignore `#` comments as scope headings in YAML/other config files. |
| MA-B3 | Medium | Table cell and heading false matches (`intelligence.ts`) | A checkmark `x`, `No downtime allowed`, or a `none` note cell in a table row can eliminate the row; `## Exclusion constraints` (a PostgreSQL feature heading) can be treated as an out-of-scope section. | Evaluate only the exact status column cell (not any cell text); require an exact heading match for scope sections. |
| MA-B4 | Low | Setext `Non-goals` / `Out of scope` heading | Markdown setext (underlined) scope headings are not recognized, so the list under them is still treated as requirement signals. | Recognize setext headings alongside ATX (`##`) headings in the Markdown scope tracker. |

All four issues fail in the conservative direction (the requirement may be
missed, so the engine keeps the current stack instead of proposing an unsafe
migration). They were left unfixed during the code/data freeze and are documented
in the product docs as known limitations.

## Other documented limitations (not blockers)

- Migration Advisor: compatibility is source-backed only (`knowledge.ts`), unmapped
  pairs stay `UNKNOWN`; recorded repository measurements are unverified and the
  benchmark runner measures the FinishOps host application only; requirement
  negation is English-only; masking is pattern-based; rate limits are in-memory.
  See [docs/migration-advisor.md](migration-advisor.md#9-known-limitations).
- Security: `X-Forwarded-For` trust, in-memory rate limits, SSRF egress, upload
  memory bound (chunked bodies), HTTPS push token handling, `FINISHOPS_LOCAL_ROOTS`
  scope, key rotation and missing CSP header are documented in
  [docs/SECURITY-AUDIT.md](SECURITY-AUDIT.md#kalan-riskler-ve-operasyon-notlar%C4%B1).
- mock-detector medium/low advisory findings (76 medium, 23 low at release time;
  0 high) remain as cleanup work; they do not block the DoD `unwired-code` gate.
