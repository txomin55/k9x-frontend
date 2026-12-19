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

describe("rawRequest on a 503", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as typeof fetch;
  });

  it("switches maintenance on when the body says so, whoever asked", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(503, { error: "maintenance", on: true }),
    );
    const { rawRequest, MaintenanceError, HttpRequestError } =
      await loadClient();
    const { isMaintenanceOn } = await import(
      "@/stores/maintenance/maintenance"
    );

    const error = await rawRequest({ path: "/stages" }).catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(MaintenanceError);
    expect(error).toBeInstanceOf(HttpRequestError);
    expect((error as InstanceType<typeof HttpRequestError>).status).toBe(503);
    expect(isMaintenanceOn()).toBe(true);
  });

  it("leaves any other 503 as a plain HTTP error", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(503, { error: "Service Unavailable" }),
    );
    const { rawRequest, MaintenanceError, HttpRequestError } =
      await loadClient();
    const { isMaintenanceOn } = await import(
      "@/stores/maintenance/maintenance"
    );

    const error = await rawRequest({ path: "/stages" }).catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(HttpRequestError);
    expect(error).not.toBeInstanceOf(MaintenanceError);
    expect((error as Error).message).toBe("Service Unavailable");
    expect(isMaintenanceOn()).toBe(false);
  });

  it("leaves a 503 without a JSON body alone", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("Bad gateway", { status: 503 }),
    );
    const { rawRequest, MaintenanceError } = await loadClient();
    const { isMaintenanceOn } = await import(
      "@/stores/maintenance/maintenance"
    );

    const error = await rawRequest({ path: "/stages" }).catch(
      (reason: unknown) => reason,
    );

    expect(error).not.toBeInstanceOf(MaintenanceError);
    expect(isMaintenanceOn()).toBe(false);
  });
});

describe("rawRequest on a maintenance 503 with a session", () => {
  const fetchMock = vi.fn();
  const maintenance = () => jsonResponse(503, { error: "maintenance", on: true });

  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as typeof fetch;
    globalThis.localStorage.setItem("k9x_access_token", "forgotten");
  });

  afterEach(() => {
    globalThis.localStorage.clear();
  });

  it("refreshes once and retries a public path with the token: support passes", async () => {
    fetchMock
      .mockResolvedValueOnce(maintenance())
      .mockResolvedValueOnce(jsonResponse(200, "fresh"))
      .mockResolvedValueOnce(jsonResponse(200, [{ id: "s1" }]));
    const { rawRequest } = await loadClient();

    await expect(rawRequest({ path: "/stages" })).resolves.toEqual([
      { id: "s1" },
    ]);

    expect(fetchMock.mock.calls[0][1].headers.authorization).toBe(
      "Bearer forgotten",
    );
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/refresh$/);
    expect(fetchMock.mock.calls[2][1].headers.authorization).toBe(
      "Bearer fresh",
    );
  });

  it("is maintenance when the retry with a fresh token gets the 503 too", async () => {
    fetchMock
      .mockResolvedValueOnce(maintenance())
      .mockResolvedValueOnce(jsonResponse(200, "fresh"))
      .mockResolvedValueOnce(maintenance());
    const { rawRequest, MaintenanceError } = await loadClient();

    await expect(rawRequest({ path: "/stages" })).rejects.toBeInstanceOf(
      MaintenanceError,
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("sends the token to public paths too", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, []));
    const { rawRequest } = await loadClient();

    await rawRequest({ path: "/countries" });

    expect(fetchMock.mock.calls[0][1].headers.authorization).toBe(
      "Bearer forgotten",
    );
  });
});
