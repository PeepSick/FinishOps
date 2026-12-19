# SPEC-002: Security Finding Verification Endpoint

- Version: 1.0
- Status: Implemented
- Route: `POST /api/security/verify`

## Purpose

The endpoint asks an independent configured reviewer to cross-check a single
security finding using source files from the active user's connected project.

## Request

The caller must have a valid session cookie. The workspace is entered from the
session before files are read.

JSON body:

```json
{
  "findingId": "f-123",
  "finding": {
    "id": "f-123",
    "title": "Unvalidated redirect",
    "description": "Redirect target comes from a query parameter.",
    "location": { "file": "src/app/route.ts", "lineStart": 42 },
    "reportedBy": ["reviewer-a"]
  }
}
```

`findingId` and `finding` are required. A missing field returns HTTP 400 with
an `error` message.

## Source Collection

The route reads top-level `.ts` and `.tsx` files from the active project root
and passes their path and content to `verifyFinding`. Directories and other
file types are skipped.

If the project directory cannot be read, or a selected source file cannot be
read, the route logs the underlying error and returns HTTP 500 with an explicit
error object:

```json
{ "error": "Could not read project source files for verification" }
```

Verification does not continue with an empty source list after a read failure.

## Responses

- `200` with `{ verification, findingId }` when a reviewer returns a result.
- `200` with `{ message, findingId }` when no independent reviewer is
  available and `verifyFinding` returns null.
- `400` for missing request fields.
- `401` from the workspace/session guard when unauthenticated.
- `500` for source read failures or unexpected verification errors.

## Tests

`tests/security-verify-route.test.ts` verifies the explicit 500 response when
source files cannot be read and verifies that successfully read TypeScript
sources are forwarded to the verification engine.
