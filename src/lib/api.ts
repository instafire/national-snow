import { useCallback, useEffect, useState } from "react";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: "customer" | "admin";
  phone?: string | null;
};

/**
 * Thrown by `api()` for any non-2xx response. Carries the status so callers can tell an
 * expired session (401) apart from a validation problem (400) or a server fault (500)
 * without string-matching the message.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly path: string;
  constructor(message: string, status: number, path: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.path = path;
  }
  /** The session is gone — the caller should bounce to /login rather than show an error. */
  get isAuth() {
    return this.status === 401 || this.status === 403;
  }
}

/** Turn anything thrown by `fetch`/`api()` into a sentence worth showing a customer. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status >= 500) return "Our server had a problem. Please try again in a moment.";
    return err.message;
  }
  if (err instanceof TypeError) return "Can't reach the server — check your connection.";
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

export async function api<T = any>(
  path: string,
  opts?: { method?: string; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  const res = await fetch(path, {
    method: opts?.method ?? "GET",
    headers:
      opts?.body !== undefined
        ? { "Content-Type": "application/json", Accept: "application/json" }
        : { Accept: "application/json" },
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
    signal: opts?.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError((data as any).error || `Request failed (${res.status})`, res.status, path);
  }
  return data as T;
}

export type Loader<T> = {
  data: T | null;
  error: string | null;
  /** True only on the very first fetch, so a reload doesn't blank the screen. */
  loading: boolean;
  /** True while any fetch is in flight, including reloads. */
  refreshing: boolean;
  reload: () => void;
};

/**
 * Fetch a GET endpoint and expose loading / error / data as first-class state.
 *
 * Every page used to do `api(...).then(setState).catch(() => {})`, which swallowed the
 * error entirely: a failed request left the spinner up forever with no way to retry and no
 * hint that anything had gone wrong. Pass `null` as the path to skip fetching (e.g. while
 * the session is still resolving).
 */
export function useLoader<T>(path: string | null): Loader<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [refreshing, setRefreshing] = useState(false);
  // A counter rather than a callback identity, so `reload` is stable and the effect below
  // has a plain dependency list.
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (path === null) {
      setLoading(false);
      return;
    }
    const ac = new AbortController();
    let live = true;
    setRefreshing(true);
    api<T>(path, { signal: ac.signal })
      .then((d) => {
        if (!live) return;
        setData(d);
        setError(null);
      })
      .catch((err) => {
        if (!live || ac.signal.aborted) return;
        setError(errorMessage(err));
      })
      .finally(() => {
        if (!live) return;
        setLoading(false);
        setRefreshing(false);
      });
    return () => {
      live = false;
      ac.abort();
    };
  }, [path, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { data, error, loading, refreshing, reload };
}

export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: SessionUser | null }>("/api/auth/me");
      setUser(data.user);
    } catch {
      // A failed /me is indistinguishable from "not signed in" as far as the UI cares.
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      window.alert("Sign out failed. Check your connection and try again.");
      return false;
    }
    setUser(null);
    return true;
  }, []);

  return { user, loading, refresh, logout };
}
