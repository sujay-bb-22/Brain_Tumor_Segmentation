import { useEffect, useState } from "react";
import { ApiError, fetchHealth } from "../services/api";
import type { HealthResponse } from "../types/api";

export interface ApiStatusState {
  online: boolean | null;
  health: HealthResponse | null;
  error: string | null;
  checkedAt: Date | null;
}

export function useApiStatus(pollIntervalMs = 15_000): ApiStatusState {
  const [status, setStatus] = useState<ApiStatusState>({
    online: null,
    health: null,
    error: null,
    checkedAt: null,
  });

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();

    const check = async () => {
      try {
        const health = await fetchHealth(controller.signal);
        if (mounted) {
          setStatus({ online: health.api_status === "ok", health, error: null, checkedAt: new Date() });
        }
      } catch (error) {
        if (!mounted || (error instanceof ApiError && error.code === "aborted")) return;
        setStatus({
          online: false,
          health: null,
          error: error instanceof Error ? error.message : "API health check failed.",
          checkedAt: new Date(),
        });
      }
    };

    void check();
    const interval = window.setInterval(() => void check(), pollIntervalMs);
    return () => {
      mounted = false;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [pollIntervalMs]);

  return status;
}
