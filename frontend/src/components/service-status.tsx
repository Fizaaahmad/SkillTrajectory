"use client";

import { useEffect, useState } from "react";

async function readStatus(): Promise<string> {
  try {
    const response = await fetch("/api/health", {
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    const health = await response.json();
    return response.ok && health.status === "ready"
      ? "Backend and database connected"
      : "Services unavailable — start the backend and database";
  } catch {
    return "Services unavailable — check your connection";
  }
}

export function ServiceStatus() {
  const [state, setState] = useState("Checking services");
  const [checking, setChecking] = useState(false);

  async function refresh() {
    setState(await readStatus());
    setChecking(false);
  }

  useEffect(() => {
    let active = true;
    void readStatus().then((status) => {
      if (active) setState(status);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="status-panel" aria-label="Service status">
      <div>
        <p className="eyebrow">Local environment</p>
        <p role="status">{state}</p>
      </div>
      <button
        onClick={() => {
          setChecking(true);
          void refresh();
        }}
        disabled={checking}
      >
        {checking ? "Checking…" : "Check connection"}
      </button>
    </section>
  );
}
