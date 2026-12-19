import { isTargetConnected, targetRoot, TargetUnavailableError } from "./target";

/**
 * Called after the workspace context is set in a route handler. Returns 409 if
 * the project directory is unavailable.
 *
 * `allowUnconnected`: for read endpoints that show an empty dashboard to an
 * account with no connected project. A connected project whose directory was deleted still gets 409.
 */
export function guardTarget(options: { allowUnconnected?: boolean } = {}): Response | null {
  if (options.allowUnconnected && !isTargetConnected()) return null;
  try {
    targetRoot();
    return null;
  } catch (error) {
    if (!(error instanceof TargetUnavailableError)) throw error;
    return Response.json(
      { code: "TARGET_UNAVAILABLE", error: error.message },
      { status: 409, headers: { "cache-control": "no-store" } },
    );
  }
}
