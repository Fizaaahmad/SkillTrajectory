import { describe, expect, it, vi } from "vitest";
import { checkBackend } from "./health";

describe("backend connectivity", () => {
  it("accepts a ready database and schema", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      Response.json({
        status: "ready",
        database: "connected",
        schema: "ready",
      }),
    );
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "ready",
    });
  });
  it.each([503, 500])("handles HTTP %s", async (status) => {
    const fetcher = vi.fn().mockResolvedValue(new Response("", { status }));
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "unavailable",
    });
  });
  it("handles connection failures", async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error("offline"));
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "unavailable",
    });
  });
  it("rejects malformed readiness responses", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(Response.json({ status: "ready" }));
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "unavailable",
    });
  });
});
