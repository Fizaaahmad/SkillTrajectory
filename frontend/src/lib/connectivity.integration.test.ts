import { describe, expect, it } from "vitest";

// Explicit opt-in: requires the three running local services, never starts/stops them.
describe.skipIf(process.env.RUN_SERVICE_TESTS !== "1")(
  "local service connectivity",
  () => {
    const frontend = process.env.FRONTEND_TEST_URL ?? "http://127.0.0.1:3000";
    const backend = process.env.BACKEND_TEST_URL ?? "http://127.0.0.1:8000";

    it("serves the landing page", async () => {
      const response = await fetch(frontend, {
        signal: AbortSignal.timeout(10000),
      });
      expect(response.status).toBe(200);
      expect(await response.text()).toContain("Grounded in evidence");
    });

    it("reports database readiness through both HTTP layers", async () => {
      const response = await fetch(new URL("/health/ready", backend), {
        signal: AbortSignal.timeout(10000),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        status: "ready",
        database: "connected",
        schema: "ready",
        reason: null,
      });
      const proxy = await fetch(new URL("/api/health", frontend), {
        signal: AbortSignal.timeout(10000),
      });
      expect(proxy.status).toBe(200);
      expect(proxy.headers.get("cache-control")).toBe("no-store");
      expect(await proxy.json()).toEqual({ status: "ready" });
    });
  },
);
