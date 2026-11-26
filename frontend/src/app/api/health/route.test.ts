import { describe, expect, it, vi } from "vitest";
import { GET } from "./route";

describe("health proxy route", () => {
  it("returns ready with no-store and uses server configuration", async () => {
    vi.stubEnv("BACKEND_URL", "http://127.0.0.1:8001");
    const fetcher = vi.fn().mockResolvedValue(
      Response.json({
        status: "ready",
        database: "connected",
        schema: "ready",
        reason: null,
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    const response = await GET(new Request("http://localhost/api/health"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "ready" });
    expect(fetcher.mock.calls[0][0].origin).toBe("http://127.0.0.1:8001");
  });
  it("returns a safe 503 for invalid backend configuration", async () => {
    vi.stubEnv("BACKEND_URL", "invalid");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await GET(new Request("http://localhost/api/health"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      status: "unavailable",
      reason: "configuration_error",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("preserves schema failures and status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            status: "not_ready",
            database: "connected",
            schema: "not_ready",
            reason: "schema_not_ready",
          },
          { status: 503 },
        ),
      ),
    );
    const response = await GET(new Request("http://localhost/api/health"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      status: "unavailable",
      reason: "schema_not_ready",
    });
  });
});
