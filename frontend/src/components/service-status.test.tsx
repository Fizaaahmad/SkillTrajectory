// @vitest-environment jsdom
import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ServiceStatus } from "./service-status";
import { BROWSER_TIMEOUT_MS, PROXY_TIMEOUT_MS } from "@/lib/health";

afterEach(cleanup);

function deferred() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("service status", () => {
  it.each([null, {}, { status: "unavailable", reason: "constructor" }])(
    "rejects malformed proxy responses",
    async (body) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));
      render(<ServiceStatus />);
      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toContain("Unexpected"),
      );
      expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(
        false,
      );
    },
  );

  it("reports invalid JSON without mislabeling it as a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{")));
    render(<ServiceStatus />);
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Unexpected"),
    );
  });

  it("blocks overlapping initial/manual checks and allows refresh after completion", async () => {
    const first = deferred();
    const fetcher = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValue(
        Response.json(
          { status: "unavailable", reason: "schema_not_ready" },
          { status: 503 },
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    render(<ServiceStatus />);
    const button = screen.getByRole("button") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => {
      first.resolve(Response.json({ status: "ready" }));
    });
    expect(screen.getByRole("status").textContent).toContain("connected");
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Alembic"),
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("aborts on unmount and ignores late results", async () => {
    const request = deferred();
    const fetcher = vi.fn().mockReturnValue(request.promise);
    vi.stubGlobal("fetch", fetcher);
    const view = render(<ServiceStatus />);
    const signal = fetcher.mock.calls[0][1].signal as AbortSignal;
    view.unmount();
    expect(signal.aborted).toBe(true);
    await act(async () => {
      request.resolve(Response.json({ status: "ready" }));
    });
  });

  it("handles StrictMode effect replay without stale responses winning", async () => {
    const first = deferred();
    const second = deferred();
    const fetcher = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    vi.stubGlobal("fetch", fetcher);
    render(
      <StrictMode>
        <ServiceStatus />
      </StrictMode>,
    );
    await act(async () => {
      second.resolve(Response.json({ status: "ready" }));
    });
    await act(async () => {
      first.resolve(
        Response.json(
          { status: "unavailable", reason: "database_unavailable" },
          { status: 503 },
        ),
      );
    });
    expect(screen.getByRole("status").textContent).toContain("connected");
  });

  it("handles network failure and re-enables the button", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<ServiceStatus />);
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain(
        "Backend unavailable",
      ),
    );
    expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("uses a larger browser timeout and reports expiration", async () => {
    expect(BROWSER_TIMEOUT_MS).toBeGreaterThan(PROXY_TIMEOUT_MS);
    const controller = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(controller.signal);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, options) =>
          new Promise((_resolve, reject) => {
            options.signal.addEventListener("abort", () =>
              reject(new Error("aborted")),
            );
          }),
      ),
    );
    render(<ServiceStatus />);
    await act(async () => {
      controller.abort();
    });
    expect(screen.getByRole("status").textContent).toContain("timed out");
    expect(timeout).toHaveBeenCalledWith(BROWSER_TIMEOUT_MS);
  });
});
