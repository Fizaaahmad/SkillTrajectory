export type Health = { status: "ready" | "unavailable" };

export async function checkBackend(
  baseUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<Health> {
  try {
    const response = await fetcher(new URL("/health/ready", baseUrl), {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { status: "unavailable" };
    const body = await response.json();
    return {
      status:
        body.status === "ready" &&
        body.database === "connected" &&
        body.schema === "ready"
          ? "ready"
          : "unavailable",
    };
  } catch {
    return { status: "unavailable" };
  }
}
