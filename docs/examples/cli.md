# CLI Examples

`cli/finish.mjs` is a dependency-free Node script for quick repository checks.
Run it from the root of the project you want to inspect.

## Audit

```bash
node cli/finish.mjs audit
```

The audit command checks for required project files such as README, changelog,
license, security policy, contributing guide, Dockerfile and CI workflow, then
prints a short readiness summary.

## Doctor and Ship

```bash
node cli/finish.mjs doctor
node cli/finish.mjs ship
```

Use `doctor` for a release health diagnosis and `ship` for pre-ship validation.
`release` creates release artifacts only after the checks pass; `status` prints
the current project summary.

## Exit Handling

Run the CLI from the repository root because it resolves checked paths against
the current working directory. Errors are printed with the failing path or
check name instead of being hidden, so the command can be used as a local
pre-flight step before running the web audit.
