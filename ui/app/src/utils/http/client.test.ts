import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const startGoogleInteractiveLogin = vi.hoisted(() => vi.fn());

vi.mock("@/utils/google-auth/googleAuth", () => ({
  startGoogleInteractiveLogin,
}));

vi.mock("@/stores/i18n/i18n", () => ({
  getCurrentLocale: () => "es",
  persistNotificationTranslations: vi.fn(),
}));

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status,
  });

const loadClient = () => import("@/utils/http/client");

describe("rawRequest on a 401", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    startGoogleInteractiveLogin.mockReset();
    globalThis.fetch = fetchMock as typeof fetch;
    globalThis.localStorage.setItem("k9x_access_token", "expired");
  });

  afterEach(() => {
    globalThis.localStorage.clear();
  });

  it("refreshes the token and retries the request with it", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse(200, "fresh"))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));
    const { rawRequest } = await loadClient();

    await expect(rawRequest({ path: "/secured/judges/1" })).resolves.toEqual({
      ok: true,
    });

    expect(fetchMock.mock.calls[2][1].headers.authorization).toBe(
      "Bearer fresh",
    );
    expect(globalThis.localStorage.getItem("k9x_access_token")).toBe("fresh");
  });

  it("reports an expired session and asks to log in when the refresh is rejected", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    const { rawRequest, SessionExpiredError } = await loadClient();

    await expect(
      rawRequest({ path: "/secured/judges/1" }),
    ).rejects.toBeInstanceOf(SessionExpiredError);

    expect(startGoogleInteractiveLogin).toHaveBeenCalledTimes(1);
    expect(globalThis.localStorage.getItem("k9x_access_token")).toBeNull();
  });

  it("leaves the login to the caller when it opts out of the redirect", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    const { rawRequest, SessionExpiredError } = await loadClient();

    await expect(
      rawRequest({
        path: "/secured/judges/1",
        redirectOnSessionExpired: false,
      }),
    ).rejects.toBeInstanceOf(SessionExpiredError);

    expect(startGoogleInteractiveLogin).not.toHaveBeenCalled();
  });

  it("keeps the session when the refresh fails on the network", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { rawRequest, NetworkRequestError } = await loadClient();

    await expect(
      rawRequest({ path: "/secured/judges/1" }),
    ).rejects.toBeInstanceOf(NetworkRequestError);

    expect(startGoogleInteractiveLogin).not.toHaveBeenCalled();
    expect(globalThis.localStorage.getItem("k9x_access_token")).toBe("expired");
  });

  it("treats a 401 after a successful refresh as a rejected request, not an expired session", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse(200, "fresh"))
      .mockResolvedValueOnce(jsonResponse(401, { msg: "Not the organizer" }));
    const { rawRequest, HttpRequestError, SessionExpiredError } =
      await loadClient();

    const error = await rawRequest({ path: "/secured/stages/1" }).catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(HttpRequestError);
    expect(error).not.toBeInstanceOf(SessionExpiredError);
    expect(startGoogleInteractiveLogin).not.toHaveBeenCalled();
  });

  it("reports an expired session for a secured request made without a token", async () => {
    globalThis.localStorage.removeItem("k9x_access_token");
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    const { rawRequest, SessionExpiredError } = await loadClient();

    await expect(
      rawRequest({ path: "/secured/judges/1" }),
    ).rejects.toBeInstanceOf(SessionExpiredError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(startGoogleInteractiveLogin).not.toHaveBeenCalled();
  });
});
