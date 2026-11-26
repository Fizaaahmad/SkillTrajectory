import { describe, expect, it, vi } from "vitest";
import { checkBackend, PROXY_TIMEOUT_MS } from "./health";

const ready = {
  status: "ready",
  database: "connected",
  schema: "ready",
  reason: null,
};

describe("backend health contract", () => {
  it("accepts a ready schema and disables caching", async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json(ready));
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "ready",
    });
    expect(fetcher.mock.calls[0][0].pathname).toBe("/health/ready");
    expect(fetcher.mock.calls[0][1].cache).toBe("no-store");
  });
  it.each([
    {
      database: "unavailable",
      schema: "unknown",
      reason: "database_unavailable",
    },
    { database: "connected", schema: "not_ready", reason: "schema_not_ready" },
    { database: "connected", schema: "unknown", reason: "check_failed" },
  ])("preserves safe failure category $reason", async (failure) => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        Response.json({ status: "not_ready", ...failure }, { status: 503 }),
      );
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "unavailable",
      reason: failure.reason,
    });
  });
  it.each([
    null,
    {},
    { status: "ready" },
    { ...ready, reason: "schema_not_ready" },
  ])("rejects invalid responses", async (body) => {
    const fetcher = vi.fn().mockResolvedValue(Response.json(body));
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "unavailable",
      reason: "invalid_response",
    });
  });
  it("handles invalid JSON", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("{"));
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "unavailable",
      reason: "invalid_response",
    });
  });
  it("handles upstream HTTP failures", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response("", { status: 500 }));
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "unavailable",
      reason: "backend_unavailable",
    });
  });
  it("handles connection errors", async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error("private details"));
    expect(await checkBackend("http://localhost:8000", fetcher)).toEqual({
      status: "unavailable",
      reason: "backend_unavailable",
    });
  });
  it.each([
    "bad-url",
    "file:///etc/passwd",
    "http://user:secret@localhost",
    "http://localhost/path",
  ])("rejects invalid backend settings without fetching", async (url) => {
    const fetcher = vi.fn();
    expect(await checkBackend(url, fetcher)).toEqual({
      status: "unavailable",
      reason: "configuration_error",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("applies its timeout budget", async () => {
    const controller = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(controller.signal);
    const fetcher = vi.fn(
      (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    );
    const pending = checkBackend("http://localhost:8000", fetcher);
    controller.abort();
    expect(await pending).toEqual({ status: "unavailable", reason: "timeout" });
    expect(timeout).toHaveBeenCalledWith(PROXY_TIMEOUT_MS);
  });
  it("propagates caller cancellation", async () => {
    const controller = new AbortController();
    const fetcher = vi.fn(
      (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    );
    const pending = checkBackend(
      "http://localhost:8000",
      fetcher,
      controller.signal,
    );
    controller.abort();
    expect(await pending).toEqual({
      status: "unavailable",
      reason: "backend_unavailable",
    });
  });
});
