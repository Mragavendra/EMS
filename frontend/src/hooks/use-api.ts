"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, buildUrl, errorMessage } from "@/lib/api";

type Query = Record<string, string | number | boolean | null | undefined>;

/**
 * Loads JSON from the API and reloads when the path or query changes.
 * Pass `null` as the path to skip loading.
 */
export function useApi<T>(path: string | null, query?: Query) {
  const url = path ? buildUrl(path, query) : null;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(url));
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!url) return;
    const id = ++requestId.current;
    setLoading(true);
    try {
      const result = await apiFetch<T>(url);
      if (id === requestId.current) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (id === requestId.current) setError(errorMessage(err, "Failed to load data"));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  return { data, error, loading, reload: load, setData };
}
