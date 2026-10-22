import { clearSession } from '@/lib/session';
import { loginUrl } from '@/lib/auth-navigation';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface EvaluationRecipe {
  id: string;
  task: string;
  dataset: string;
  config: Record<string, string | number | boolean | null>;
}

export interface EvaluationJob {
  uuid: string;
  status: 'queued' | 'running' | 'awaiting_review' | 'succeeded' | 'rejected' | 'failed' | 'cancelled';
  task: string;
  dataset: string;
  recipe_id: string;
  attempts: number;
  error: string | null;
  created_at: string;
  lease_expires_at: string | null;
  metrics: Record<string, number> | null;
  run_id: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
}

export const evaluationApi = {
  details: (uuid: string) => fetchAPI<EvaluationJob & { specification: unknown; result: unknown }>(`/admin/evaluations/${uuid}`, { headers: getAuthHeader(), cache: 'no-store' }),
  review: (uuid: string, decision: 'approved' | 'rejected', notes?: string) => fetchAPI<EvaluationJob>(`/admin/evaluations/${uuid}/review`, { method: 'POST', headers: getAuthHeader(), body: JSON.stringify({ decision, notes }) }),
  recipes: () => fetchAPI<EvaluationRecipe[]>('/admin/evaluations/recipes', { headers: getAuthHeader() }),
  jobs: (uuid: string) => fetchAPI<EvaluationJob[]>(`/admin/evaluations?submission_uuid=${encodeURIComponent(uuid)}`, { headers: getAuthHeader(), cache: 'no-store' }),
  enqueue: (uuid: string, recipe: string) => fetchAPI<EvaluationJob>('/admin/evaluations', {
    method: 'POST', headers: getAuthHeader(), body: JSON.stringify({ submission_uuid: uuid, recipe_id: recipe }),
  }),
  cancel: (uuid: string) => fetchAPI<EvaluationJob>(`/admin/evaluations/${uuid}/cancel`, { method: 'POST', headers: getAuthHeader() }),
};

export interface TaskSummary {
  task_name: string;
  description: string;
  model_count: number;
  dataset_count: number;
  /** Every metric the task accepts, ranking metric first. */
  metrics: string[];
}

export interface OverallLeaderboardEntry {
  rank: number;
  model_name: string;
  /** Ranking metric per task, keyed by task name. */
  scores: Record<string, number | null>;
  /** Every metric with a result, task name -> metric name -> value. */
  metric_scores: Record<string, Record<string, number>>;
  supported_tasks?: string[];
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
  mask_rate?: number | null;
  run_id?: string | null;
  provenance?: BenchmarkProvenance | null;
  created_at: string;
  model: ModelRead;
  dataset: DatasetRead;
  task: { id: number; name: string; description: string | null };
  metric: { id: number; name: string; higher_is_better: boolean };
}

/** Public experiment metadata returned by /results; older rows can omit it. */
export interface BenchmarkProvenance {
  protocol?: { name?: string; tsl_commit?: string; training_seed?: number; description?: string };
  config?: Record<string, unknown>;
  script_sha256?: string;
  dataset_files?: { path: string; size: number; sha256: string }[];
  training_seed?: number;
  environment?: {
    python?: string;
    platform?: string;
    gpu?: string;
    cuda?: string;
    packages?: Record<string, string>;
    worker_sha256?: Record<string, string>;
    cuda_visible_devices?: string | null;
  };
}

// ─── CMS Content ─────────────────────────────────────────────────────────────

export interface PageContent {
  slug: string;
  title: string;
  content: string;
  breadcrumb_label: string | null;
  sort_order: number;
  // Admin endpoints only — /content/pages omits both (it is already filtered to published).
  id?: number;
  is_published?: boolean;
}

export interface SiteSetting {
  key: string;
  value: string;
}

/** Admin page listings contain metadata; fetch getPage before editing the body. */
export type PageContentSummary = Omit<PageContent, 'content'>;

export interface ResearchPaper {
  id: number;
  title: string;
  url: string;
  code: string | null;
  venue: string | null;
  category: string;
  starred: boolean;
}

// ─── Accounts ─────────────────────────────────────────────────────────────────

/** One account, as `UserAccountRead` returns it from /auth/me, /admin/me and
 *  /admin/users. Profile fields are null on accounts created before signup
 *  started collecting them. */
export interface UserAccount {
  id: number;
  username: string;
  role: string;
  is_active: boolean;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  education: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  created_at: string;
}
export type AdminUser = UserAccount;
export type UserProfile = UserAccount;

/** Everything needed to create an account. `/admin/users` adds `role`. */
export interface AccountCreate {
  username: string;
  password: string;
  full_name: string;
  email: string;
  education: string;
  phone?: string;
  linkedin_url?: string;
  github_url?: string;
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

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); this.name = 'ApiError'; }
}

async function fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...(typeof FormData !== 'undefined' && options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(options?.headers || {}),
      },
    });
    if (!response.ok) {
      if (response.status === 401 && !url.includes('/login') && !url.includes('/register')) {
        if (typeof window !== 'undefined') {
          const requestAuth = new Headers(options?.headers).get('Authorization');
          const currentToken = localStorage.getItem('token') || localStorage.getItem('admin_token');
          // A late failure from an old session must not log out a new login.
          if (requestAuth && currentToken && requestAuth === `Bearer ${currentToken}`) {
            clearSession();
            if (window.location.pathname !== '/login') {
              window.location.assign(loginUrl(window.location.pathname + window.location.search, true));
            }
          }
        }
      }
      let errorMsg = `API Error: ${response.status} ${response.statusText}`;
      try {
        const errorData = await response.json();
        const detail = errorData?.detail;
        if (typeof detail === 'string') {
          errorMsg = detail;
        } else if (Array.isArray(detail)) {
          errorMsg = detail.map((e: { msg?: string }) => e.msg).filter(Boolean).join(', ') || errorMsg;
        }
      } catch {
        // response body was not JSON; keep the status-line message
      }
      throw new ApiError(errorMsg, response.status);
    }
    // DELETE endpoints answer 204 with no body — response.json() would throw.
    if (response.status === 204) return undefined as T;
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

/** Message from a caught error. fetchAPI always throws Error, so this beats
 *  `catch (e: any) { e.message }` without losing the server's detail text. */
export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}


// ─── Public API ───────────────────────────────────────────────────────────────

export interface DashboardStats {
  models_count: number;
  datasets_count: number;
  results_count: number;
}

export interface MetricConfig {
  name: string;
  higher_is_better: boolean;
  is_primary: boolean;
}

/** A task plus the metrics it accepts, from GET /tasks/config (backed by the
 *  task_metrics table). Use this rather than hardcoding metric names or sort
 *  directions — it is what makes an admin-created task work. */
export interface TaskConfig {
  id: number;
  name: string;
  description: string | null;
  metrics: MetricConfig[];
  primary_metric: string | null;
}

export const api = {
  getTasksSummary: () => fetchAPI<TaskSummary[]>('/tasks/summary'),
  getTaskConfigs: () => fetchAPI<TaskConfig[]>('/tasks/config', { cache: 'no-store' }),
  getOverallLeaderboard: () => fetchAPI<OverallLeaderboardEntry[]>('/leaderboard/overall'),
  getLeaderboard: (task: string, dataset: string, metric: string) =>
    fetchAPI<LeaderboardEntry[]>(`/leaderboard?task=${encodeURIComponent(task)}&dataset=${encodeURIComponent(dataset)}&metric=${encodeURIComponent(metric)}`),
  getModelDetails: (name: string) => fetchAPI<ModelDetail>(`/models/${encodeURIComponent(name)}/details`),
  getDatasetDetails: (name: string) => fetchAPI<DatasetDetail>(`/datasets/${encodeURIComponent(name)}/details`),
  getModels: () => fetchAPI<ModelRead[]>('/models'),
  getDatasets: () => fetchAPI<DatasetRead[]>('/datasets'),
  getResults: (filters?: { model?: string; dataset?: string; task?: string; metric?: string }) => {
    const params = new URLSearchParams();
    if (filters?.model) params.append('model', filters.model);
    if (filters?.dataset) params.append('dataset', filters.dataset);
    if (filters?.task) params.append('task', filters.task);
    if (filters?.metric) params.append('metric', filters.metric);
    const queryString = params.toString();
    return fetchAPI<ResultRead[]>(`/results${queryString ? `?${queryString}` : ''}`, { cache: 'no-store' });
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

/** A registered model as the admin panel sees it. `tasks` and `result_count` are
 *  derived from the model's results — there is no tasks column on a model. */
export interface AdminModel {
  id: number;
  name: string;
  description: string | null;
  paper_title: string | null;
  paper_url: string | null;
  github_url: string | null;
  publication_year: number | null;
  created_at: string;
  result_count: number;
  tasks: string[];
}

export interface ModelWrite {
  name: string;
  description?: string | null;
  paper_title?: string | null;
  paper_url?: string | null;
  github_url?: string | null;
  publication_year?: number | null;
}

/** A benchmark result flattened to names (GET /admin/models/{id}/results). */
export interface AdminResult {
  id: number;
  model_name: string;
  task_name: string;
  dataset_name: string;
  metric_name: string;
  value: number;
  prediction_horizon: number | null;
  lookback_window: number | null;
}

export interface ResultWrite {
  model_name: string;
  task_name: string;
  dataset_name: string;
  metric_name: string;
  value: number;
  prediction_horizon?: number | null;
  lookback_window?: number | null;
}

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
    fetchAPI<PageContentSummary[]>('/admin/pages', { headers: getAuthHeader() }),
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
    fetchAPI<void>(`/admin/papers/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    }),

  // Tasks
  listTasks: () =>
    fetchAPI<TaskRead[]>('/admin/tasks', { headers: getAuthHeader() }),
  updateTask: (taskName: string, description: string, content?: string) =>
    fetchAPI<TaskRead>(`/admin/tasks/${encodeURIComponent(taskName)}`, {
      method: 'PUT',
      body: JSON.stringify({ description, content }),
      headers: getAuthHeader(),
    }),

  // Every metric, for the tasks that accept any of them (no task_metrics rows).
  listMetrics: () =>
    fetchAPI<{ id: number; name: string; higher_is_better: boolean }[]>('/admin/metrics', { headers: getAuthHeader() }),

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
    fetchAPI<void>(`/admin/datasets/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    }),

  // Models
  listModels: () =>
    fetchAPI<AdminModel[]>('/admin/models', { headers: getAuthHeader() }),
  createModel: (body: ModelWrite) =>
    fetchAPI<AdminModel>('/admin/models', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  updateModel: (id: number, body: ModelWrite) =>
    fetchAPI<AdminModel>(`/admin/models/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  deleteModel: (id: number) =>
    fetchAPI<void>(`/admin/models/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    }),

  // Benchmark results. A model's tasks are the tasks of its results, so this is
  // where a model's task coverage is actually changed.
  listModelResults: (modelId: number) =>
    fetchAPI<AdminResult[]>(`/admin/models/${modelId}/results`, { headers: getAuthHeader() }),
  createResult: (body: ResultWrite) =>
    fetchAPI<unknown>('/results', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  updateResult: (id: number, body: ResultWrite) =>
    fetchAPI<AdminResult>(`/admin/results/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: getAuthHeader(),
    }),
  deleteResult: (id: number) =>
    fetchAPI<void>(`/admin/results/${id}`, {
      method: 'DELETE',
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
  createUser: (body: AccountCreate & { role: string }) =>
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
    fetchAPI<void>(`/admin/users/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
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

  reviewModelSubmission: (
    uuid: string,
    status: 'approved' | 'rejected' | 'deletion_approved' | 'deletion_rejected',
    adminNotes?: string,
    supportedTasks?: string[]
  ) =>
    fetchAPI<ModelSubmission>(`/admin/models/submissions/${uuid}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, admin_notes: adminNotes, supported_tasks: supportedTasks }),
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


export const authApi = {
  login: (username: string, password: string, adminLogin: boolean = false) =>
    fetchAPI<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, admin_login: adminLogin }),
    }),

  // Signing up logs you straight in — the response is a token, not a profile.
  register: (body: AccountCreate) =>
    fetchAPI<TokenResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getMe: () =>
    fetchAPI<UserProfile>('/auth/me', { headers: getAuthHeader() }),
};

export interface UploadChecks {
  checked: string[];
  warnings: string[];
  scope: string;
}

export interface StoredFileRead {
  uuid: string;
  original_filename: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  checksum_sha256: string;
  upload_checks?: UploadChecks | null;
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
    return fetchAPI<StoredFileRead>('/datasets/upload-file', {
      method: 'POST', headers: getAuthHeader(), body: formData,
    });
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
  uploadFile: async (file: File, tasks: string[] = []): Promise<StoredFileRead> => {
    const formData = new FormData();
    formData.append('file', file);
    const query = new URLSearchParams();
    tasks.forEach(task => query.append('supported_tasks', task));
    return fetchAPI<StoredFileRead>(`/models/upload-file?${query.toString()}`, {
      method: 'POST', headers: getAuthHeader(), body: formData,
    });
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

  updateSubmission: (uuid: string, payload: ModelSubmissionCreate) =>
    fetchAPI<ModelSubmission>(`/models/submissions/${uuid}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
      headers: getAuthHeader(),
    }),

  requestDeletion: (uuid: string, reason?: string) =>
    fetchAPI<ModelSubmission>(`/models/submissions/${uuid}/request-deletion`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason || undefined }),
      headers: getAuthHeader(),
    }),

  cancelDeletion: (uuid: string) =>
    fetchAPI<ModelSubmission>(`/models/submissions/${uuid}/cancel-deletion`, {
      method: 'POST',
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



