# FinishOps Examples

This directory contains runnable request examples and sample output shapes.
The JSON files are valid payloads for the local API; replace IDs and project
paths with values from your own workspace.

## CLI Examples

Run the bundled CLI from a repository root:

```bash
node cli/finish.mjs audit
node cli/finish.mjs doctor
node cli/finish.mjs ship
node cli/finish.mjs status
```

See [cli.md](cli.md) for expected output and exit behavior.

## API Examples

Create a scan job with `create-job.json`:

```bash
curl -b cookies.txt -H "content-type: application/json" \
  -d @docs/examples/create-job.json \
  http://localhost:3000/api/jobs
```

`callback.json` shows the job-status shape a client callback can receive from
the job polling endpoint. See [api.md](api.md) for authentication, polling and
the report endpoint.

## Report Example

`GET /api/report?format=pdf` returns an HTML document with print styles and a
browser print call; `GET /api/report?download=1` downloads the same document.
See [report.md](report.md) for the request flow and filename.

## Files

- `create-job.json`: request body for `POST /api/jobs` with a scan job.
- `callback.json`: example job completion/status object for client handlers.
- `cli.md`, `api.md`, `report.md`: short guides with real endpoint paths.
