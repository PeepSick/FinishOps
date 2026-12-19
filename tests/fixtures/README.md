# Test fixtures

All repositories and files under `tests/fixtures/migration/` are synthetic sample
projects used by the Migration Advisor tests. They are not real applications or
real deployments.

**Fake credentials only.** `tests/fixtures/migration/secret-leak/` intentionally
contains fake API keys, tokens and a database URL so the redaction tests can prove
those values never appear in analysis or exports. The values are obvious test
placeholders (`TestOnlyVal1d`, `FAKE...`, `...EXAMPLE`) and are documented in that
fixture's `README.md`, `env.local`, and `src/client.js`. Any credentials in other
fixtures (for example the local compose URL in `small-monolith/docker-compose.yml`)
are likewise test-only values, not real secrets.
