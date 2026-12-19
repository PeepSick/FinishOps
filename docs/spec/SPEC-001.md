# SPEC-001: Repository Scan and Audit Finding Contract

- Version: 1.0
- Status: Implemented
- Source of truth: `src/lib/scanner.ts`, `src/lib/scan-types.ts`

## Purpose

This specification defines what `scanRepository(root)` reads, how it scores
files and how it returns serializable audit findings for the console.

## Inputs and Safety

The scanner walks the filesystem under the selected root and skips only known
noise directories: `.git`, `.next`, `.workspaces`, `node_modules`, `dist`,
`build` and `.turbo`. Dot directories that can carry project configuration,
including `.github` and `.claude`, are scanned. Symlinks are not followed.

Text files are UTF-8 files up to 1 MB with a recognized text extension or a
known extensionless name such as `Dockerfile`, `Makefile`, `VERSION`, `LICENSE`,
`COPYING` or `README`. Files over the limit, unreadable files and empty files
are returned with `present: true`, completeness 0 and an `unreadable` issue;
they are never silently scored as complete.

## Output

`ScanResult` contains the root path, the count of present files, the `files`
array and the `findings` array.

Each `AuditFinding` has:

- `key`: stable identifier used by the queue and Definition of Done.
- `label`: display name.
- `category`: one of `architecture`, `tests`, `documentation`, `security`,
  `release`, `unwired`.
- `paths`: evidence paths associated with the item.
- `completeness`: integer from 0 to 100.
- `detail`: human-readable explanation that must agree with the score.

## Scoring Rules

- Documentation files are scored by language-independent concept groups from
  `src/lib/scanner-i18n.ts`. Missing concepts produce `missing-section` issues.
- Lockfiles are recognized by `package-lock.json`, `pnpm-lock.yaml`,
  `yarn.lock` and `npm-shrinkwrap.json`.
- `VERSION` is checked against `package.json` and the first version heading in
  `RELEASE_NOTES.md`. A mismatch reduces the version item to 50 and adds an
  explicit issue.
- Mock and unwired findings use `softCompleteness` from `src/lib/ops.ts` with a
  floor of 5; a detector failure is scored 0 with a reason.
- Every finding in the result is derived from file evidence or a detector run.
  Missing evidence is reported as zero, not estimated.
