// ---------------------------------------------------------------------------
// lab/labApi.ts - the Security Lab's requests to our own API.
//
// Same rules as lib/api.ts: our own origin only, no cookies. The leaked-
// password look-up lives in password.ts, next to the code that proves what
// it sends.
// ---------------------------------------------------------------------------

import type { DomainReport, LabConnection } from "../../../shared/lab";
import { ApiError } from "../lib/api";

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal, credentials: "omit", headers: { Accept: "application/json" } });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(body?.error ?? "The server could not answer that request.", response.status);
  }
  return (await response.json()) as T;
}

export const labApi = {
  me: (signal?: AbortSignal) => getJson<LabConnection>("/api/lab/me", signal),
  domain: (name: string, signal?: AbortSignal) => getJson<DomainReport>(`/api/lab/domain?name=${encodeURIComponent(name)}`, signal),
};

// One line for the lab's summary strip.
export type LabResult = { tone: "good" | "warn" | "bad" | "info"; text: string };
