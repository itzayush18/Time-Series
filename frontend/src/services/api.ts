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
  content: string | null;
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
  content: string | null;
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
      if (response.status === 401 && !url.includes('/login') && !url.includes('/register')) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('admin_token');
          localStorage.removeItem('username');
          localStorage.removeItem('admin_username');
          localStorage.removeItem('role');
          localStorage.removeItem('admin_role');
          window.location.href = '/login';
        }
      }
      let errorMsg = `API Error: ${response.status} ${response.statusText}`;
      try {
        const errorData = await response.json();
        if (errorData && errorData.detail) {
          if (typeof errorData.detail === 'string') {
            errorMsg = errorData.detail;
          } else if (Array.isArray(errorData.detail)) {
            errorMsg = errorData.detail.map((e: any) => e.msg).join(', ');
          }
        }
      } catch (_) {
        // failed to parse json
      }
      throw new Error(errorMsg);
    }
    return (await response.json()) as T;
  } catch (error) {
    console.error(`Error calling API endpoint: ${url}`, error);
    throw error;
  }
}

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('token') || localStorage.getItem('admin_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}


// ─── Public API ───────────────────────────────────────────────────────────────

export interface DashboardStats {
  models_count: number;
  datasets_count: number;
  results_count: number;
}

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
  getStats: () => fetchAPI<DashboardStats>('/stats'),
  getDatasetByName: (name: string) => fetchAPI<DatasetRead>(`/datasets/${encodeURIComponent(name)}`),
  getTaskByName: (name: string) => fetchAPI<TaskRead>(`/tasks/${encodeURIComponent(name)}`),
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
    fetchAPI<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, admin_login: true }),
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
  updateTask: (taskName: string, description: string, content?: string) =>
    fetchAPI<TaskRead>(`/admin/tasks/${taskName}`, {
      method: 'PUT',
      body: JSON.stringify({ description, content }),
      headers: getAuthHeader(),
    }),

  // Datasets
  listDatasets: () =>
    fetchAPI<DatasetRead[]>('/admin/datasets', { headers: getAuthHeader() }),
  createDataset: (body: { name: string; domain: string; description?: string; time_series_count: number; frequency: string; variables_count: number; content?: string }) =>
    fetchAPI<DatasetRead>('/admin/datasets', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  updateDataset: (id: number, body: { name: string; domain: string; description?: string; time_series_count: number; frequency: string; variables_count: number; content?: string }) =>
    fetchAPI<DatasetRead>(`/admin/datasets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  deleteDataset: (id: number) =>
    fetch(`${BASE_URL}/admin/datasets/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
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
  // Submissions (Admin)
  listSubmissions: (status?: string) =>
    fetchAPI<DatasetSubmission[]>(`/admin/datasets/submissions${status ? `?status=${status}` : ''}`, {
      headers: getAuthHeader(),
    }),

  checkDuplicates: (uuid: string) =>
    fetchAPI<DuplicateWarning[]>(`/admin/datasets/submissions/${uuid}/duplicates`, {
      headers: getAuthHeader(),
    }),

  reviewSubmission: (uuid: string, status: 'approved' | 'rejected', adminNotes?: string) =>
    fetchAPI<DatasetSubmission>(`/admin/datasets/submissions/${uuid}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, admin_notes: adminNotes }),
      headers: getAuthHeader(),
    }),

  getAuditTrail: (uuid: string) =>
    fetchAPI<AuditLogEntry[]>(`/admin/datasets/submissions/${uuid}/audit-trail`, {
      headers: getAuthHeader(),
    }),

  deleteDatasetSubmission: (uuid: string) =>
    fetchAPI<{ message: string }>(`/datasets/submissions/${uuid}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    }),

  // Model Submissions (Admin)
  listModelSubmissions: (status?: string) =>
    fetchAPI<ModelSubmission[]>(`/admin/models/submissions${status ? `?status=${status}` : ''}`, {
      headers: getAuthHeader(),
    }),

  reviewModelSubmission: (uuid: string, status: 'approved' | 'rejected', adminNotes?: string) =>
    fetchAPI<ModelSubmission>(`/admin/models/submissions/${uuid}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, admin_notes: adminNotes }),
      headers: getAuthHeader(),
    }),

  getModelAuditTrail: (uuid: string) =>
    fetchAPI<ModelAuditLogEntry[]>(`/admin/models/submissions/${uuid}/audit-trail`, {
      headers: getAuthHeader(),
    }),

  deleteModelSubmission: (uuid: string) =>
    fetchAPI<{ message: string }>(`/models/submissions/${uuid}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    }),
};


export interface UserProfile {
  id: number;
  username: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export const authApi = {
  login: (username: string, password: string, adminLogin: boolean = false) =>
    fetchAPI<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, admin_login: adminLogin }),
    }),

  register: (username: string, password: string) =>
    fetchAPI<UserProfile>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  getMe: () =>
    fetchAPI<UserProfile>('/auth/me', { headers: getAuthHeader() }),
};

export interface StoredFileRead {
  uuid: string;
  original_filename: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  checksum_sha256: string;
  status: string;
  created_at: string;
}

export interface DatasetSubmissionCreate {
  name: string;
  domain: string;
  description?: string;
  time_series_count: number;
  frequency: string;
  variables_count: number;
  content?: string;
  license?: string;
  citation?: string;
  doi?: string;
  homepage?: string;
  paper_url?: string;
  authors?: string[];
  publication_year?: number;
  tags?: string[];
  supported_tasks?: string[];
  file_uuid?: string;
}

export interface DatasetSubmission {
  id: number;
  uuid: string;
  name: string;
  domain: string;
  description: string | null;
  time_series_count: number;
  frequency: string;
  variables_count: number;
  content: string | null;
  license: string | null;
  citation: string | null;
  doi: string | null;
  homepage: string | null;
  paper_url: string | null;
  authors: string[] | null;
  publication_year: number | null;
  tags: string[] | null;
  supported_tasks: string[] | null;
  approval_status: string;
  is_published: boolean;
  file_uuid: string | null;
  file: StoredFileRead | null;
  submitted_by_username: string | null;
  reviewed_by_username: string | null;
  reviewed_at: string | null;
  admin_notes: string | null;
  created_at: string | null;
}

export interface DuplicateWarning {
  match_type: string;
  existing_dataset_name: string;
  existing_dataset_uuid: string;
  message: string;
}

export interface AuditLogEntry {
  uuid: string;
  action: string;
  performed_by_username: string | null;
  notes: string | null;
  created_at: string;
}

export const datasetSubmissionApi = {
  uploadFile: async (file: File): Promise<StoredFileRead> => {
    const formData = new FormData();
    formData.append('file', file);
    const headers = getAuthHeader();
    const response = await fetch(`${BASE_URL}/datasets/upload-file`, {
      method: 'POST',
      headers: {
        ...headers,
      },
      body: formData,
    });
    if (!response.ok) {
      const errJson = await response.json().catch(() => null);
      throw new Error(errJson?.detail || `Upload failed with status ${response.status}`);
    }
    return response.json();
  },

  submitProposal: (payload: DatasetSubmissionCreate) =>
    fetchAPI<DatasetSubmission>('/datasets/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: getAuthHeader(),
    }),

  getMySubmissions: () =>
    fetchAPI<DatasetSubmission[]>('/datasets/my-submissions', {
      headers: getAuthHeader(),
    }),

  deleteSubmission: (uuid: string) =>
    fetchAPI<{ message: string }>(`/datasets/submissions/${uuid}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    }),
};

// ─── Model Submission Types ───────────────────────────────────────────────────

export interface ModelSubmissionCreate {
  name: string;
  description?: string;
  paper_url?: string;
  github_url?: string;
  paper_title?: string;
  authors?: string[];
  publication_year?: number;
  tags?: string[];
  supported_tasks?: string[];
  content?: string;
  file_uuid?: string;
}

export interface ModelSubmission {
  id: number;
  uuid: string;
  name: string;
  description: string | null;
  paper_url: string | null;
  github_url: string | null;
  paper_title: string | null;
  authors: string[] | null;
  publication_year: number | null;
  tags: string[] | null;
  supported_tasks: string[] | null;
  content: string | null;
  approval_status: string;
  is_published: boolean;
  file_uuid: string | null;
  file: StoredFileRead | null;
  submitted_by_username: string | null;
  reviewed_by_username: string | null;
  reviewed_at: string | null;
  admin_notes: string | null;
  created_at: string | null;
}

export interface ModelAuditLogEntry {
  uuid: string;
  action: string;
  performed_by_username: string | null;
  notes: string | null;
  created_at: string;
}

// ─── Model Submission API ─────────────────────────────────────────────────────

export const modelSubmissionApi = {
  uploadFile: async (file: File): Promise<StoredFileRead> => {
    const formData = new FormData();
    formData.append('file', file);
    const headers = getAuthHeader();
    const response = await fetch(`${BASE_URL}/models/upload-file`, {
      method: 'POST',
      headers: { ...headers },
      body: formData,
    });
    if (!response.ok) {
      const errJson = await response.json().catch(() => null);
      throw new Error(errJson?.detail || `Upload failed with status ${response.status}`);
    }
    return response.json();
  },

  submitProposal: (payload: ModelSubmissionCreate) =>
    fetchAPI<ModelSubmission>('/models/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: getAuthHeader(),
    }),

  getMySubmissions: () =>
    fetchAPI<ModelSubmission[]>('/models/my-submissions', {
      headers: getAuthHeader(),
    }),

  deleteSubmission: (uuid: string) =>
    fetchAPI<{ message: string }>(`/models/submissions/${uuid}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    }),
};

export const fileApi = {
  getDownloadUrl: (fileUuid: string): string => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('token') || localStorage.getItem('admin_token')) : '';
    return `${BASE_URL}/files/download/${fileUuid}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },
};



