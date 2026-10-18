"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type ResultRead, type TaskConfig } from "@/services/api";
import {
  benchmarkTasks,
  PROTOCOL_SCOPE,
  type BenchmarkTask,
} from "@/lib/benchmark-catalog";
import {
  groupBenchmarkRuns,
  overallTaskLeaderboard,
  type BenchmarkRun,
} from "@/lib/benchmark-results";

export function taskLeaderboard(
  task: BenchmarkTask,
  config: TaskConfig | undefined,
  runs: BenchmarkRun[],
  dataset = "",
) {
  const metric =
    config?.metrics.find((m) => m.name === config.primary_metric) ??
    config?.metrics.find((m) => m.is_primary);
  const selected = runs.filter(
    (run) => run.task === task.name && (!dataset || run.dataset === dataset),
  );
  return {
    metric,
    ...(metric
      ? overallTaskLeaderboard(selected, metric, PROTOCOL_SCOPE.name)
      : { rows: [], datasets: 0, comparisons: 0 }),
  };
}

export function useLeaderboard() {
  const [state, setState] = useState<{
    configs: TaskConfig[];
    results: ResultRead[];
    loading: boolean;
    error: boolean;
  }>({ configs: [], results: [], loading: true, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([api.getTaskConfigs(), api.getResults()])
      .then(([configs, results]) => {
        if (active)
          setState({ configs, results, loading: false, error: false });
      })
      .catch(() => {
        if (active)
          setState({ configs: [], results: [], loading: false, error: true });
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const runs = useMemo(
    () => groupBenchmarkRuns(state.results),
    [state.results],
  );
  const tasks = useMemo(() => benchmarkTasks(state.configs), [state.configs]);
  return {
    ...state,
    runs,
    tasks,
    retry: () => {
      setState((previous) => ({ ...previous, loading: true, error: false }));
      setAttempt((value) => value + 1);
    },
  };
}
