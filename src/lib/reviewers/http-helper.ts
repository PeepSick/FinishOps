const MAX_RESPONSE_SIZE = 10 * 1024 * 1024; // 10MB
const FALLBACK_TIMEOUT = 120_000; // 2 minutes

/**
 * Per-reviewer HTTP budget. Local models (Ollama on modest hardware) routinely
 * need more than two minutes for one batch, so this is tunable:
 * FINISHOPS_REVIEW_TIMEOUT_MS=300000.
 */
export function reviewerTimeoutMs(): number {
  const raw = Number(process.env.FINISHOPS_REVIEW_TIMEOUT_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : FALLBACK_TIMEOUT;
}

export interface HttpRequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  timeout?: number;
  maxResponseSize?: number;
}

export interface HttpRequestResult {
  ok: boolean;
  status: number;
  data: string;
  error?: string;
}

export async function httpRequest(
  url: string,
  options: HttpRequestOptions = {},
): Promise<HttpRequestResult> {
  const {
    method = "GET",
    headers = {},
    body,
    timeout = reviewerTimeoutMs(),
    maxResponseSize = MAX_RESPONSE_SIZE,
  } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const contentLength = response.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > maxResponseSize) {
      return { ok: false, status: response.status, data: "", error: "Response too large" };
    }

    const text = await response.text();
    if (text.length > maxResponseSize) {
      return { ok: false, status: response.status, data: "", error: "Response too large" };
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: text,
        error: `HTTP ${response.status}`,
      };
    }

    return { ok: true, status: response.status, data: text };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, status: 0, data: "", error: "Request timeout" };
    }
    return { ok: false, status: 0, data: "", error: "Request failed" };
  } finally {
    clearTimeout(timer);
  }
}

export function validateBaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
