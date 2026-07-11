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
  dataset_performance: Record<string, number | string>[];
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

// ─── CMS Content ─────────────────────────────────────────────────────────────

export interface PageContent {
  slug: string;
  title: string;
  content: string;
  breadcrumb_label: string | null;
  sort_order: number;
}

export interface SiteSetting {
  key: string;
  value: string;
}

export interface ResearchPaper {
  id: number;
  title: string;
  url: string;
  code: string | null;
  venue: string | null;
  category: string;
  starred: boolean;
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export interface AdminUser {
  id: number;
  username: string;
  role: string;
  is_active: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  role: string;
  username: string;
}

export interface TaskRead {
  id: number;
  name: string;
  description: string | null;
}

// ─── Fetch Helpers ────────────────────────────────────────────────────────────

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
      if (response.status === 401 && !url.includes('/admin/login')) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('admin_token');
          localStorage.removeItem('admin_username');
          localStorage.removeItem('admin_role');
          window.location.href = '/admin/login';
        }
      }
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    console.error(`Error calling API endpoint: ${url}`, error);
    throw error;
  }
}

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('admin_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ─── Public API ───────────────────────────────────────────────────────────────

export const api = {
  getTasksSummary: () => fetchAPI<TaskSummary[]>('/tasks/summary'),
  getOverallLeaderboard: () => fetchAPI<OverallLeaderboardEntry[]>('/leaderboard/overall'),
  getLeaderboard: (task: string, dataset: string, metric: string) =>
    fetchAPI<LeaderboardEntry[]>(`/leaderboard?task=${encodeURIComponent(task)}&dataset=${encodeURIComponent(dataset)}&metric=${encodeURIComponent(metric)}`),
  getModelDetails: (name: string) => fetchAPI<ModelDetail>(`/models/${encodeURIComponent(name)}/details`),
  getDatasetDetails: (name: string) => fetchAPI<DatasetDetail>(`/datasets/${encodeURIComponent(name)}/details`),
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
  },
};

// ─── Content API (public) ─────────────────────────────────────────────────────

export const contentApi = {
  getPage: (slug: string) => fetchAPI<PageContent>(`/content/pages/${slug}`),
  listPages: () => fetchAPI<PageContent[]>('/content/pages'),
  getSettings: () => fetchAPI<SiteSetting[]>('/content/settings'),
  getSetting: (key: string) => fetchAPI<SiteSetting>(`/content/settings/${key}`),
  listPapers: () => fetchAPI<ResearchPaper[]>('/content/papers'),
};

// ─── Admin API (protected) ────────────────────────────────────────────────────

export const adminApi = {
  login: (username: string, password: string) =>
    fetchAPI<TokenResponse>('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  getMe: () =>
    fetchAPI<AdminUser>('/admin/me', { headers: getAuthHeader() }),

  // Pages
  listPages: () =>
    fetchAPI<PageContent[]>('/admin/pages', { headers: getAuthHeader() }),
  getPage: (slug: string) =>
    fetchAPI<PageContent>(`/admin/pages/${slug}`, { headers: getAuthHeader() }),
  updatePage: (slug: string, body: { title: string; content: string; breadcrumb_label?: string; sort_order?: number; is_published?: boolean }) =>
    fetchAPI<PageContent>(`/admin/pages/${slug}`, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),

  // Papers
  createPaper: (body: { title: string; url: string; code?: string; venue?: string; category: string; starred: boolean }) =>
    fetchAPI<ResearchPaper>('/admin/papers', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  updatePaper: (id: number, body: { title: string; url: string; code?: string; venue?: string; category: string; starred: boolean }) =>
    fetchAPI<ResearchPaper>(`/admin/papers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  deletePaper: (id: number) =>
    fetch(`${BASE_URL}/admin/papers/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    }),

  // Tasks
  listTasks: () =>
    fetchAPI<TaskRead[]>('/admin/tasks', { headers: getAuthHeader() }),
  updateTask: (taskName: string, description: string) =>
    fetchAPI<TaskRead>(`/admin/tasks/${taskName}`, {
      method: 'PUT',
      body: JSON.stringify({ description }),
      headers: getAuthHeader(),
    }),

  // Settings
  listSettings: () =>
    fetchAPI<{ id: number; key: string; value: string; description: string | null }[]>('/admin/settings', { headers: getAuthHeader() }),
  updateSetting: (key: string, value: string) =>
    fetchAPI<SiteSetting>(`/admin/settings/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
      headers: getAuthHeader(),
    }),

  // Users (superadmin only)
  listUsers: () =>
    fetchAPI<AdminUser[]>('/admin/users', { headers: getAuthHeader() }),
  createUser: (body: { username: string; password: string; role: string }) =>
    fetchAPI<AdminUser>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  updateUser: (id: number, body: { password?: string; role?: string; is_active?: boolean }) =>
    fetchAPI<AdminUser>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  deleteUser: (id: number) =>
    fetch(`${BASE_URL}/admin/users/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
    }),
};
