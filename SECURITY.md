<div align="center">

# Security Policy

</div>

---

## Reporting a Vulnerability

If you discover a security vulnerability in FinishOps, please report it responsibly.

**DO NOT** open a public GitHub issue for security vulnerabilities.

### How to Report

1. **Email**: Send details to security@finishops.app
2. **GitHub private vulnerability reporting**: [Report a vulnerability](https://github.com/PeepSick/FinishOps/security/advisories/new) (preferred for confidential details)
3. **Subject**: `[SECURITY] Brief description`
4. **Include**:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if any)

### What to Include


```markdown
## Vulnerability Description
[Clear description of the security issue]

## Steps to Reproduce
1. [Step 1]
2. [Step 2]
3. [Step 3]

## Impact
[What could an attacker achieve?]

## Affected Versions
[List affected versions]

## Suggested Fix
[Optional: Your recommendation]
```


## Response Timeline

| Stage | Timeline |
|-------|----------|
| Acknowledgment | Within 48 hours |
| Initial Assessment | Within 5 business days |
| Fix Development | Depends on severity |
| Disclosure | After fix is released |

## Disclosure Policy

1. **Report received** — We acknowledge receipt
2. **Assessment** — We evaluate severity and impact
3. **Fix development** — We develop and test a fix
4. **Release** — We release the fix
5. **Disclosure** — We publish a security advisory

We request that you:

- Give us reasonable time to address the issue
- Do not publicly disclose until a fix is available
- Act in good faith to avoid privacy violations

## Scope

### In Scope

- Authentication bypass
- Authorization issues
- SQL injection
- Cross-site scripting (XSS)
- Remote code execution
- Secrets exposure
- Privilege escalation
- Data exposure

### Out of Scope

- Denial of service (DoS)
- Social engineering
- Physical attacks
- Issues in third-party dependencies (report upstream)

## Security Best Practices

### For Users

1. **Keep updated** — Use the latest version
2. **Environment variables** — Never commit secrets
3. **Database** — Use strong passwords, restrict access
4. **Network** — Run behind HTTPS in production
5. **Dependencies** — Regularly update packages

### For Developers

1. **Input validation** — Validate all user input
2. **Parameterized queries** — Use Drizzle ORM properly
3. **Secrets** — Never hardcode credentials
4. **Auth** — Implement proper authentication
5. **CORS** — Configure appropriately
6. **CSP** — Set Content Security Policy headers

## Dependencies

We regularly audit dependencies:


```bash
# Check for vulnerabilities
npm audit

# Update dependencies
npm update
```


## Known Security Considerations

### Database Access

- PostgreSQL credentials live in `DATABASE_URL`; use a least-privilege database user.
- Apply the SQL migrations `drizzle/0000_initial/migration.sql` through `drizzle/0004_user_profile_plan.sql` in order on a fresh install.
- Use connection pooling (the app creates a bounded pool) and restrict network access to the database port.

### Git Operations

- Private-repo tokens are encrypted at rest (`FINISHOPS_SECRET_KEY` / `data/secret.key`) with `0600` permissions; tokens are passed to Git through an environment-only `extraheader` and are redacted from logs and responses.
- Git child processes use a fixed safety configuration (`core.hooksPath=`, `core.fsmonitor=false`, no credential helper, no ext/file protocols) and an allowlisted environment.
- Remote URLs are validated; embedded credentials, `file://`, `ext::`, `ssh://` and `http://` are rejected.

### API Routes

- `/api/*` routes require a signed session cookie except `/api/auth/login`, `/api/auth/logout`, `/api/health` and the public `/api/badge`.
- Session cookies are `httpOnly`, `SameSite=Lax`, `secure` in production, and revoked on password change via `users.session_version`.
- Rate limits are enforced in-process for login, registration, password change, token writes, audit/job creation and Migration Advisor analysis/benchmark endpoints.
- Uploads reject `.git`, traversal, symlinks/junctions and oversized bodies; workspace targets are isolated per user and unconnected accounts receive `409 TARGET_UNAVAILABLE`.
- All migration/audit/release targets come from the server-side workspace, never from client-supplied paths.

## Security Audit

This release candidate was reviewed before publication: see [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) for findings fixed (authentication, target/workspace isolation, symlink and git safety, secret redaction, Migration Advisor boundaries) and the remaining operational risks (trusted proxy headers, in-memory rate limits, egress filtering, chunked upload memory, HTTPS push credentials, CSP). Production deployments should use HTTPS, a reverse proxy that overwrites `X-Forwarded-For`, firewall egress, and a strong random `SESSION_SECRET`.

## Compliance

FinishOps is a self-hostable release operations console. For production deployments:

- Set a strong random `SESSION_SECRET` and rotate credentials/keys intentionally.
- Run behind HTTPS with a trusted reverse proxy and egress controls.
- Restrict database access and back up the `data/` directory securely.
- Set `VERIFICATION_ENGINE_TOKEN` / `FINISHOPS_SECRET_KEY` and keep `.env*`, `data/`, `.workspaces/` out of version control.
- Review `docs/SECURITY-AUDIT.md` and `docs/BACKLOG.md` after upgrades.

## Contact

- **Security Issues**: security@finishops.app
- **General Issues**: [GitHub Issues](https://github.com/PeepSick/FinishOps/issues)

---

<div align="center">

*"Security is completed before the finish."*

</div>