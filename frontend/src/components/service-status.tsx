"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BROWSER_TIMEOUT_MS,
  type Health,
  type FailureReason,
} from "@/lib/health";
import styles from "./service-status.module.css";

const messages: Record<FailureReason, string> = {
  database_unavailable:
    "Database unavailable — start PostgreSQL and check its settings.",
  schema_not_ready: "Database connected — run the Alembic migrations.",
  check_failed:
    "Database connected — readiness checks failed. Check backend logs.",
  backend_unavailable:
    "Backend unavailable — start the API and check its connection.",
  invalid_response:
    "Unexpected service response — check the backend configuration.",
  timeout: "Connection check timed out. Try again.",
  configuration_error: "Backend address is invalid. Check BACKEND_URL.",
};

async function readStatus(signal: AbortSignal): Promise<string> {
  const timeout = AbortSignal.timeout(BROWSER_TIMEOUT_MS);
  try {
    const response = await fetch("/api/health", {
      cache: "no-store",
      signal: AbortSignal.any([signal, timeout]),
    });
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      if (timeout.aborted || signal.aborted) throw error;
      return messages.invalid_response;
    }
    if (!body || typeof body !== "object") return messages.invalid_response;
    const health = body as Health;
    if (response.ok && health.status === "ready") {
      return "Backend and database connected";
    }
    if (
      health.status === "unavailable" &&
      Object.hasOwn(messages, health.reason)
    ) {
      return messages[health.reason];
    }
    return messages.invalid_response;
  } catch {
    return timeout.aborted ? messages.timeout : messages.backend_unavailable;
  }
}

export function ServiceStatus() {
  const [state, setState] = useState("Checking services");
  const [checking, setChecking] = useState(true);
  const pending = useRef<AbortController | null>(null);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {
    // Ref guards synchronous double clicks as well as the initial mount request.
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const status = await readStatus(controller.signal);
    if (pending.current === controller) pending.current = null;
    return controller.signal.aborted ? undefined : status;
  }, []);

  const finish = useCallback((status: string | undefined) => {
    if (mounted.current && status !== undefined) {
      setState(status);
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh().then(finish);
    return () => {
      mounted.current = false;
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh, finish]);

  return (
    <section
      className={styles.panel}
      aria-label="Service status"
      aria-busy={checking}
    >
      <div>
        <p className={styles.eyebrow}>Local environment</p>
        <p role="status">{state}</p>
      </div>
      <button
        className={styles.button}
        onClick={() => {
          setChecking(true);
          void refresh().then(finish);
        }}
        disabled={checking}
      >
        {checking ? "Checking…" : "Check connection"}
      </button>
    </section>
  );
}
