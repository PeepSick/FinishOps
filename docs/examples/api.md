# API Examples

## Authentication

Sign in first and keep the session cookie:

```bash
curl -c cookies.txt -H "content-type: application/json" \
  -d '{"username":"admin","password":"finishops123"}' \
  http://localhost:3000/api/auth/login
```

Use `-b cookies.txt` for authenticated endpoints. The health and badge routes
are public; project, audit, security, billing and report routes require the
session cookie.

## Run a Scan Job

```bash
curl -b cookies.txt -H "content-type: application/json" \
  -d @docs/examples/create-job.json \
  http://localhost:3000/api/jobs
```

The response is `202` with a job id. Poll `GET /api/jobs/<id>` until the job is
completed, or run the synchronous route with `POST /api/audit?sync=true` when
you need the snapshot immediately.

## Read State and Readiness

```bash
curl -b cookies.txt http://localhost:3000/api/state
curl -b cookies.txt http://localhost:3000/api/readiness
```

`/api/state` returns the full snapshot: project, scan files, audit items,
tasks, scores, Definition of Done, releases and security summary.

## Connect and Report

Set a project target with `POST /api/project` using either a git URL or a path
inside `FINISHOPS_LOCAL_ROOTS`. Open the report with:

```bash
curl -b cookies.txt "http://localhost:3000/api/report?format=pdf" -o report.html
```

See `callback.json` for the shape of a completed job returned by
`GET /api/jobs/<id>`.
