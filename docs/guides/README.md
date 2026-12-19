# FinishOps Guides

These guides cover the practical paths through a FinishOps installation:
setting up the server, running the console day to day, and handling common
failure states. The guides assume the repository root is the working
directory.

## Installation

Follow [self-hosting.md](self-hosting.md) for prerequisites, PostgreSQL,
environment variables and the Docker option. After installation run:

```bash
npm run typecheck
npm test
```

## Daily Usage

1. Start the web server and worker with `npm run dev` and `npm run worker`, or
   with your process manager of choice.
2. Sign in and connect a project from the Project Source panel or set the
   target root in the console.
3. Run **Audit**. The scanner stores findings and creates queue tasks for gaps.
4. Work through the Finish Queue. Use **PDF Report** in the Project Source
   panel for a shareable snapshot of the current readiness.
5. Run a security review before shipping and check the Definition of Done
   checklist. The release action stays locked until the required items pass.

## Security Checklist

- Set a unique `SESSION_SECRET` with at least 32 random characters.
- Keep `.env` out of version control; use `.env.example` as the template.
- Restrict `FINISHOPS_LOCAL_ROOTS` to trusted directories, or leave it empty
  to disable server-side directory browsing.
- Configure Stripe keys only on the server. Webhook verification uses the raw
  request body and fails closed when the signing secret is missing.
- Review USB+ Trust Layer and mock-detector findings before releasing code
  that adds new skills, MCP servers or UI actions.

## Troubleshooting

See [troubleshooting.md](troubleshooting.md) for authentication loops, scan
target problems, blocked releases, security panel retries and coverage output.
