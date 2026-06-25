const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface TaskSummary {
  task_name: string;
  description: string;
  model_count: number;
  dataset_count: number;
  primary_metric: string;
}

export interface OverallLeaderboardEntry {
  rank: number;
  model_name: string;
  long_term: number | null;
  short_term: number | null;
  imputation: number | null;
  classification: number | null;
  anomaly_detection: number | null;
  overall_score: number;
}

export interface LeaderboardEntry {
  rank: number;
  model_name: string;
  score: number;
  dataset_name: string;
  prediction_horizon: number | null;
  lookback_window: number | null;
}

export interface ModelPerformanceEntry {
  task_name: string;
  dataset_name: string;
  metric_name: string;
  value: number;
  rank: number;
}

export interface ModelRead {
  id: number;
  name: string;
  description: string | null;
  paper_url: string | null;
  github_url: string | null;
  publication_year: number | null;
  paper_title: string | null;
  created_at: string;
}

export interface ModelDetail {
  model: ModelRead;
  supported_tasks: string[];
  benchmark_scores: ModelPerformanceEntry[];
  dataset_performance: Record<string, number | string>[]; // chart format
}

export interface DatasetRead {
  id: number;
  name: string;
  domain: string;
  description: string | null;
  time_series_count: number;
  frequency: string;
  variables_count: number;
}

export interface DatasetDetail {
  dataset: DatasetRead;
  supported_models: string[];
  leaderboard: LeaderboardEntry[];
}

export interface ResultRead {
  id: number;
  value: number;
  prediction_horizon: number | null;
  lookback_window: number | null;
  created_at: string;
  model: ModelRead;
  dataset: DatasetRead;
  task: { id: number; name: string; description: string | null };
  metric: { id: number; name: string; higher_is_better: boolean };
}

// Fetch helper with error logging
async function fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
    });
    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    console.error(`Error calling API endpoint: ${url}`, error);
    throw error;
  }
}

export const api = {
  // Tasks Summary for Home
  getTasksSummary: () => fetchAPI<TaskSummary[]>('/tasks/summary'),
  
  // Overall leaderboard list
  getOverallLeaderboard: () => fetchAPI<OverallLeaderboardEntry[]>('/leaderboard/overall'),
  
  // Local leaderboard list for tasks/datasets
  getLeaderboard: (task: string, dataset: string, metric: string) => 
    fetchAPI<LeaderboardEntry[]>(`/leaderboard?task=${encodeURIComponent(task)}&dataset=${encodeURIComponent(dataset)}&metric=${encodeURIComponent(metric)}`),
  
  // Model details profile
  getModelDetails: (name: string) => fetchAPI<ModelDetail>(`/models/${encodeURIComponent(name)}/details`),
  
  // Dataset details profile
  getDatasetDetails: (name: string) => fetchAPI<DatasetDetail>(`/datasets/${encodeURIComponent(name)}/details`),
  
  // General lists
  getModels: () => fetchAPI<ModelRead[]>('/models'),
  getDatasets: () => fetchAPI<DatasetRead[]>('/datasets'),
  getResults: (filters?: { model?: string; dataset?: string; task?: string; metric?: string }) => {
    let params = new URLSearchParams();
    if (filters?.model) params.append('model', filters.model);
    if (filters?.dataset) params.append('dataset', filters.dataset);
    if (filters?.task) params.append('task', filters.task);
    if (filters?.metric) params.append('metric', filters.metric);
    const queryString = params.toString();
    return fetchAPI<ResultRead[]>(`/results${queryString ? `?${queryString}` : ''}`);
  }
};
