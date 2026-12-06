import { useCallback, useEffect, useRef, useState } from "react";

export interface AsyncResource<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

/**
 * Small data-loading hook: one request at a time, latest response wins, and no
 * state updates after unmount.
 *
 * `loader` must be stable (module-level function or memoised callback).
 */
export function useApiResource<T>(loader: () => Promise<T>): AsyncResource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isMounted = useRef(true);
  const requestId = useRef(0);

  const run = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(null);

    try {
      const result = await loader();
      if (isMounted.current && currentRequest === requestId.current) {
        setData(result);
        setLoading(false);
      }
    } catch (cause) {
      if (isMounted.current && currentRequest === requestId.current) {
        setError(cause instanceof Error ? cause.message : "Unexpected error.");
        setData(null);
        setLoading(false);
      }
    }
  }, [loader]);

  useEffect(() => {
    isMounted.current = true;
    void run();

    return () => {
      isMounted.current = false;
    };
  }, [run]);

  return { data, error, loading, reload: run };
}
