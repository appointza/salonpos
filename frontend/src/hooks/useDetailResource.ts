import { useEffect, useState } from "react";
import { toast } from "sonner";

export type DetailLoadState<T> =
  | { status: "loading"; data: T | null }
  | { status: "ready"; data: T }
  | { status: "not_found" }
  | { status: "error"; message: string };

/** Shared detail-page flow: skeleton while loading, not_found only after explicit miss. */
export function useDetailResource<T>(input: {
  enabled: boolean;
  cached: T | null | undefined;
  load: () => Promise<T | null | undefined>;
  isEmpty?: (value: T | null | undefined) => boolean;
}) {
  const [state, setState] = useState<DetailLoadState<T>>(() =>
    input.cached ? { status: "ready", data: input.cached } : { status: "loading", data: null },
  );

  useEffect(() => {
    if (!input.enabled) return;
    if (input.cached) {
      setState({ status: "ready", data: input.cached });
      return;
    }
    let cancelled = false;
    setState({ status: "loading", data: null });
    void input
      .load()
      .then((value) => {
        if (cancelled) return;
        const empty = input.isEmpty ? input.isEmpty(value) : value == null;
        if (empty) {
          setState({ status: "not_found" });
          return;
        }
        setState({ status: "ready", data: value as T });
      })
      .catch((e) => {
        if (cancelled) return;
        const message = e instanceof Error ? e.message : "Could not load";
        setState({ status: "error", message });
        toast.error(message);
      });
    return () => {
      cancelled = true;
    };
  }, [input.enabled, input.cached]);

  return state;
}