/**
 * Verification Engine HTTP client.
 *
 * PRD §0 Reality Rule: FinishOps does not import Verification Engine's code or
 * connect to it — HTTP only. If `VERIFICATION_ENGINE_URL` +
 * `VERIFICATION_ENGINE_TOKEN` env are configured, sends a real
 * `POST /v1/verify` request to VE; the response is validated with the local
 * contract schema (see `src/lib/contract.ts`).
 *
 * If not configured, `isVerificationEngineConfigured()` returns false and
 * the caller (audit job handler) never calls VE — does not lock the release
 * (see README "Verification DoD item").
 *
 * If unreachable / timeout, this module does NOT silently ignore it: it throws an
 * explicit `VerificationEngineError`; the caller records this with an error note in
 * `verification_runs` (see src/lib/jobs/handlers-scan.ts).
 */

import {
  VERIFICATION_CONTRACT_VERSION,
  validateEvidence,
  validateVerificationResult,
  type Evidence,
  type VerificationResult,
} from "./contract";

export class VerificationEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VerificationEngineError";
  }
}

export interface VerificationClientConfig {
  url: string;
  token: string;
  timeoutMs: number;
}

export function isVerificationEngineConfigured(): boolean {
  return Boolean(process.env.VERIFICATION_ENGINE_URL?.trim() && process.env.VERIFICATION_ENGINE_TOKEN?.trim());
}

export function loadVerificationClientConfig(): VerificationClientConfig | null {
  const url = process.env.VERIFICATION_ENGINE_URL?.trim();
  const token = process.env.VERIFICATION_ENGINE_TOKEN?.trim();
  if (!url || !token) return null;
  const timeoutMs = process.env.VERIFICATION_ENGINE_TIMEOUT_MS
    ? Number(process.env.VERIFICATION_ENGINE_TIMEOUT_MS)
    : 30_000;
  return { url: url.replace(/\/+$/, ""), token, timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 30_000 };
}

export interface VerificationEngineResponse {
  contractVersion: string;
  generatedAt: string;
  repoPath: string;
  scannedFileCount: number;
  verificationResult: VerificationResult;
  findings: unknown[];
}

export interface CallVerificationEngineArgs {
  repoPath: string;
  missionId?: string;
  requirementId?: string;
  probes?: unknown[];
}

/**
 * Sends a real HTTP request (global fetch — no mock). Validates the response
 * with local contract validators; on mismatch (VE returned a malformed/incompatible
 * body) throws an error instead of silently ignoring it.
 */
export async function callVerificationEngine(
  config: VerificationClientConfig,
  args: CallVerificationEngineArgs,
): Promise<VerificationEngineResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${config.url}/v1/verify`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.token}`,
      },
      body: JSON.stringify(args),
      signal: controller.signal,
    });
  } catch (err) {
    const e = err as Error;
    if (e.name === "AbortError") {
      throw new VerificationEngineError(
        `Verification Engine timed out (${config.timeoutMs}ms): ${config.url}/v1/verify`,
      );
    }
    throw new VerificationEngineError(
      `Could not reach Verification Engine (${config.url}/v1/verify): ${e.message}`,
    );
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let detail = "";
    try {
      detail = await res.text();
    } catch {
      /* ignore */
    }
    throw new VerificationEngineError(
      `Verification Engine returned ${res.status}: ${detail.slice(0, 500)}`,
    );
  }

  let body: VerificationEngineResponse;
  try {
    body = (await res.json()) as VerificationEngineResponse;
  } catch (err) {
    throw new VerificationEngineError(
      `Verification Engine returned invalid JSON: ${(err as Error).message}`,
    );
  }

  if (!body.verificationResult) {
    throw new VerificationEngineError(
      "Verification Engine response has no verificationResult field",
    );
  }

  if (body.contractVersion && body.contractVersion !== VERIFICATION_CONTRACT_VERSION) {
    throw new VerificationEngineError(
      `Verification Engine contract version mismatch: expected ${VERIFICATION_CONTRACT_VERSION}, got ${body.contractVersion}`,
    );
  }

  const vrCheck = validateVerificationResult(body.verificationResult);
  if (!vrCheck.valid) {
    throw new VerificationEngineError(
      `Verification Engine response does not match the contract (VerificationResult): ${vrCheck.errors.join("; ")}`,
    );
  }
  const evidence: Evidence[] = body.verificationResult.evidence ?? [];
  for (const ev of evidence) {
    const evCheck = validateEvidence(ev);
    if (!evCheck.valid) {
      throw new VerificationEngineError(
        `Verification Engine response does not match the contract (Evidence ${ev?.id ?? "?"}): ${evCheck.errors.join("; ")}`,
      );
    }
  }

  return body;
}
