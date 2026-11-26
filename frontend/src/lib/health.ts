// DB connect (2s) + bounded SQL work (~3s) < proxy (7s) < browser (9s).
export const PROXY_TIMEOUT_MS = 7000;
export const BROWSER_TIMEOUT_MS = 9000;

export type FailureReason =
  | "database_unavailable"
  | "schema_not_ready"
  | "check_failed"
  | "backend_unavailable"
  | "invalid_response"
  | "timeout"
  | "configuration_error";

export type Health =
  { status: "ready" } | { status: "unavailable"; reason: FailureReason };

export async function checkBackend(
  baseUrl: string,
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<Health> {
  let url: URL;
  try {
    url = new URL(baseUrl);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return { status: "unavailable", reason: "configuration_error" };
    }
    url.pathname = "/health/ready";
  } catch {
    return { status: "unavailable", reason: "configuration_error" };
  }

  const timeout = AbortSignal.timeout(PROXY_TIMEOUT_MS);
  try {
    const response = await fetcher(url, {
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (response.status !== 200 && response.status !== 503) {
      return { status: "unavailable", reason: "backend_unavailable" };
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      if (timeout.aborted || signal?.aborted) throw error;
      return { status: "unavailable", reason: "invalid_response" };
    }
    if (typeof body !== "object" || body === null) {
      return { status: "unavailable", reason: "invalid_response" };
    }
    const data = body as Record<string, unknown>;
    if (
      response.status === 200 &&
      data.status === "ready" &&
      data.database === "connected" &&
      data.schema === "ready" &&
      data.reason === null
    ) {
      return { status: "ready" };
    }
    if (response.status === 503 && data.status === "not_ready") {
      if (
        data.reason === "database_unavailable" &&
        data.database === "unavailable" &&
        data.schema === "unknown"
      ) {
        return { status: "unavailable", reason: data.reason };
      }
      if (
        data.database === "connected" &&
        ((data.reason === "schema_not_ready" && data.schema === "not_ready") ||
          (data.reason === "check_failed" &&
            ["not_ready", "unknown"].includes(String(data.schema))))
      ) {
        return { status: "unavailable", reason: data.reason };
      }
    }
    return { status: "unavailable", reason: "invalid_response" };
  } catch {
    return {
      status: "unavailable",
      reason: timeout.aborted ? "timeout" : "backend_unavailable",
    };
  }
}
