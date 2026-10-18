"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/services/api";

/** Keep unavailable lists distinct from a successfully loaded empty list. */
export function useAccountList<T extends { uuid: string }>(
  load: () => Promise<T[]>,
  enabled: boolean,
) {
  const [state, setState] = useState<{
    items: T[];
    loading: boolean;
    error: string;
  }>({ items: [], loading: true, error: "" });
  const [revision, setRevision] = useState(0);
  const sequence = useRef(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const request = ++sequence.current;
    load()
      .then((items) => {
        if (active && request === sequence.current)
          setState({ items, loading: false, error: "" });
      })
      .catch((error) => {
        if (active && request === sequence.current)
          setState((value) => ({
            ...value,
            loading: false,
            error: errorMessage(error, "We could not load your submissions."),
          }));
      });
    return () => {
      active = false;
    };
  }, [load, enabled, revision]);
  const refresh = useCallback(() => {
    setState((value) => ({ ...value, loading: true, error: "" }));
    setRevision((value) => value + 1);
  }, []);
  const upsert = useCallback((item: T) => {
    sequence.current++;
    setState((value) => ({
      ...value,
      loading: true,
      error: "",
      items: value.items.some((existing) => existing.uuid === item.uuid)
        ? value.items.map((existing) =>
            existing.uuid === item.uuid ? item : existing,
          )
        : [item, ...value.items],
    }));
    setRevision((value) => value + 1);
  }, []);
  const remove = useCallback((uuid: string) => {
    sequence.current++;
    setState((value) => ({
      ...value,
      loading: true,
      error: "",
      items: value.items.filter((item) => item.uuid !== uuid),
    }));
    setRevision((value) => value + 1);
  }, []);
  return { ...state, refresh, upsert, remove };
}
