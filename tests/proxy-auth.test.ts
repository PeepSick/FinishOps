import { describe, it, expect, beforeEach, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verifySessionClaims: vi.fn(),
  dbLimit: vi.fn(),
}));

vi.mock("next/server", () => {
  class NextResponse extends Response {
    static json(body: unknown, init?: { status?: number }) {
      return new Response(JSON.stringify(body), {
        status: init?.status ?? 200,
        headers: { "content-type": "application/json" },
      });
    }
    static next(init?: { request?: { headers?: Headers } }) {
      return {
        nextInit: init,
        cookies: { set: vi.fn() },
        headers: new Headers(),
      };
    }
  }
  return { NextResponse };
});

vi.mock("@/lib/session", () => ({
  verifySessionClaims: mocks.verifySessionClaims,
  SESSION_COOKIE: "fo_session",
}));

vi.mock("drizzle-orm", () => ({
  eq: (...args: unknown[]) => args,
}));

vi.mock("@/db/schema", () => ({
  users: { sessionVersion: "sessionVersion", id: "id" },
}));

vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: (...args: unknown[]) => mocks.dbLimit(...args),
        }),
      }),
    }),
  },
}));

const USER_HEADER = "x-finishops-user-id";

function fakeReq(url: string, opts: { header?: string; cookie?: string; headers?: Record<string, string> } = {}): never {
  const headers = new Headers(opts.headers ?? {});
  if (opts.header) headers.set(USER_HEADER, opts.header);
  return {
    nextUrl: new URL(url),
    headers,
    cookies: {
      get: (name: string) => (opts.cookie && name === "fo_session" ? { value: opts.cookie } : undefined),
    },
  } as never;
}

beforeEach(() => {
  mocks.verifySessionClaims.mockReset();
  mocks.dbLimit.mockReset();
  mocks.verifySessionClaims.mockResolvedValue(null);
  mocks.dbLimit.mockResolvedValue([{ version: 0 }]);
});

describe("proxy: internal identity header spoofing", () => {
  it("does not pass the client x-finishops-user-id header to the handler on public API endpoints", async () => {
    const { proxy } = await import("../src/proxy");
    for (const url of [
      "http://localhost/api/auth/login",
      "http://localhost/api/auth/register",
      "http://localhost/api/badge",
      "http://localhost/api/billing/webhook",
    ]) {
      const res = (await proxy(fakeReq(url, { header: "999" }))) as unknown as {
        nextInit?: { request?: { headers?: Headers } };
      };
      expect(res.nextInit?.request?.headers?.get(USER_HEADER), url).toBeNull();
    }
  });

  it("strips a forged internal identity header on page requests too (including with a lang parameter)", async () => {
    const { proxy } = await import("../src/proxy");
    for (const url of ["http://localhost/", "http://localhost/?lang=tr"]) {
      const res = (await proxy(fakeReq(url, { header: "999" }))) as unknown as {
        nextInit?: { request?: { headers?: Headers } };
      };
      expect(res.nextInit?.request?.headers?.get(USER_HEADER), url).toBeNull();
    }
  });

  it("writes the user from the token instead of the client's forged header when the session is verified", async () => {
    mocks.verifySessionClaims.mockResolvedValue({ userId: 7, version: 0 });
    mocks.dbLimit.mockResolvedValue([{ version: 0 }]);
    const { proxy } = await import("../src/proxy");
    const res = (await proxy(fakeReq("http://localhost/api/project", { header: "999", cookie: "valid-token" }))) as unknown as {
      nextInit?: { request?: { headers?: Headers } };
    };
    expect(res.nextInit?.request?.headers?.get(USER_HEADER)).toBe("7");
  });

  it("returns 401 on session version mismatch and 503 on DB error (fail-closed)", async () => {
    mocks.verifySessionClaims.mockResolvedValue({ userId: 7, version: 0 });
    mocks.dbLimit.mockResolvedValueOnce([{ version: 1 }]);
    const { proxy } = await import("../src/proxy");
    const mismatch = (await proxy(fakeReq("http://localhost/api/project", { cookie: "valid-token" }))) as Response;
    expect(mismatch.status).toBe(401);

    mocks.dbLimit.mockRejectedValueOnce(new Error("db down"));
    const dbDown = (await proxy(fakeReq("http://localhost/api/project", { cookie: "valid-token" }))) as Response;
    expect(dbDown.status).toBe(503);
  });
});
