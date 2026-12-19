import { describe, it, expect, afterEach, vi } from "vitest";
import {
  SECURITY_LOAD_ERROR,
  fetchSecurityState,
} from "../src/lib/security/panel-loader";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("security panel loader", () => {
  it("returns a visible error state and logs when fetch rejects", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await fetchSecurityState(async () => {
      throw new Error("network down");
    });

    expect(result).toEqual({ ok: false, error: SECURITY_LOAD_ERROR });
    expect(log).toHaveBeenCalled();
  });

  it("returns a visible error state and logs when the API responds non-OK", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await fetchSecurityState(async () => new Response("boom", { status: 503 }));

    expect(result).toEqual({ ok: false, error: SECURITY_LOAD_ERROR });
    expect(log).toHaveBeenCalled();
  });

  it("returns parsed data on a successful response", async () => {
    const result = await fetchSecurityState<{ reviewers: string[] }>(
      async () => new Response(JSON.stringify({ reviewers: ["local"] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    expect(result).toEqual({ ok: true, data: { reviewers: ["local"] } });
  });
});
