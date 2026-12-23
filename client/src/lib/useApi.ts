// ---------------------------------------------------------------------------
// lib/useApi.ts - "load this from the server" for a page.
//
// Gives a page its data, a loading flag and a friendly error. The request
// is cancelled if the visitor leaves first, so a slow answer never updates
// a page that is gone. `status` tells "not found" (404) apart from "down".
// ---------------------------------------------------------------------------

import { useEffect, useState } from "react";
import { ApiError } from "./api";

export type Loaded<T> = { data: T | null; loading: boolean; error: string | null; status: number | null };

export function useApi<T>(load: (signal: AbortSignal) => Promise<T>, dependencies: unknown[]): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ data: null, loading: true, error: null, status: null });

  useEffect(() => {
    const controller = new AbortController();
    // Keep the previous data on screen while the next request runs, so
    // "Load more" never blanks the list.
    setState((previous) => ({ ...previous, loading: true, error: null, status: null }));
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, loading: false, error: null, status: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          data: null,
          loading: false,
          error: error instanceof ApiError ? error.message : "Could not reach the server. Please try again in a moment.",
          status: error instanceof ApiError ? error.status : null,
        });
      });
    return () => controller.abort();
    // The caller lists what the request depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);

  return state;
}
