export type SecurityLoadResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export const SECURITY_LOAD_ERROR =
  "Security panel could not be loaded. Check the server connection and retry.";

/**
 * Loads the initial security state for the panel. Errors are logged and
 * returned as an explicit failure so the UI can show a retryable message
 * instead of leaving the panel silently empty.
 */
export async function fetchSecurityState<T>(
  fetcher: typeof fetch = fetch,
): Promise<SecurityLoadResult<T>> {
  try {
    const res = await fetcher("/api/security");
    if (!res.ok) {
      throw new Error(`Security API returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (error) {
    console.error("[security] Failed to load security state:", error);
    return { ok: false, error: SECURITY_LOAD_ERROR };
  }
}
