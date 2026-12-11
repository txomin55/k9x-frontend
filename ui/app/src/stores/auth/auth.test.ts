import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/secured/fetch-user-data/fetchUserData", () => ({
  clearCachedUserData: vi.fn(),
  fetchCachedUserData: vi.fn(),
}));

vi.mock("@/utils/local-first/query_snapshots/localFirstQueryCache", () => ({
  clearLocalFirstQueryCache: vi.fn(),
}));

vi.mock("@/utils/local-first/storage/localFirstDatabase", () => ({
  clearLocalFirstData: vi.fn(),
}));

const tokenFor = (sub: string) =>
  [
    "eyJhbGciOiJIUzI1NiJ9",
    btoa(JSON.stringify({ sub })).replace(/=+$/, ""),
    "signature",
  ].join(".");

describe("startSession", () => {
  afterEach(() => {
    globalThis.localStorage.clear();
  });

  it("stores the token and tells whether the same user logged in again", async () => {
    const { clearAuth, startSession } = await import("@/stores/auth/auth");

    expect(startSession(tokenFor("judge@k9x.test"))).toBe(false);
    expect(globalThis.localStorage.getItem("k9x_access_token")).toBe(
      tokenFor("judge@k9x.test"),
    );
    expect(startSession(tokenFor("judge@k9x.test"))).toBe(true);
    expect(startSession(tokenFor("other@k9x.test"))).toBe(false);

    clearAuth();

    expect(startSession(tokenFor("other@k9x.test"))).toBe(false);
  });

  it("never matches a token it cannot read", async () => {
    const { startSession } = await import("@/stores/auth/auth");

    expect(startSession("not-a-jwt")).toBe(false);
    expect(startSession("not-a-jwt")).toBe(false);
  });
});
