export const extractErrorMessage = async (
  response: Response,
): Promise<string | undefined> => {
  try {
    const contentType = response.headers.get("content-type") ?? "";

    if (contentType.includes("application/json")) {
      const data = (await response.json()) as Record<string, unknown> | null;
      const message = data?.msg ?? data?.message ?? data?.error ?? data?.detail;

      return typeof message === "string" && message.length > 0
        ? message
        : undefined;
    }

    const text = (await response.text()).trim();

    return text.length > 0 ? text : undefined;
  } catch {
    return undefined;
  }
};
