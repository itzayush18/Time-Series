'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  User, 
  Calendar, 
  LogOut, 
  Activity, 
  Award,
  Clock,
  Sparkles,
  UploadCloud,
  FileCheck,
  CheckCircle2,
  XCircle,
  Clock3,
  FileText,
  Link as LinkIcon,
  Book,
  Plus,
  AlertCircle,
  AlertTriangle,
  Trash2,
  Download,
  Edit3,
  RotateCcw,
  X
} from 'lucide-react';
import Link from 'next/link';
import TiptapEditor from '@/components/admin/TiptapEditor';
import {
  authApi,
  api,
  datasetSubmissionApi,
  modelSubmissionApi,
  fileApi,
  errorMessage,
  UserProfile,
  DashboardStats,
  DatasetSubmission,
  ModelSubmission,
  StoredFileRead,
  TaskConfig
} from '@/services/api';
import { taskLabel, useTaskConfigs } from '@/lib/tasks';
import { clearStored } from '@/lib/stored';


function EditModelModal({
  submission,
  taskConfigs,
  tasksLoading,
  onClose,
  onSaved,
}: {
  submission: ModelSubmission;
  taskConfigs: TaskConfig[];
  tasksLoading: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(submission.name);
  const [description, setDescription] = useState(submission.description || '');
  const [paperTitle, setPaperTitle] = useState(submission.paper_title || '');
  const [paperUrl, setPaperUrl] = useState(submission.paper_url || '');
  const [githubUrl, setGithubUrl] = useState(submission.github_url || '');
  const [authorsStr, setAuthorsStr] = useState((submission.authors || []).join(', '));
  const [pubYear, setPubYear] = useState<number | ''>(submission.publication_year || '');
  const [tagsStr, setTagsStr] = useState((submission.tags || []).join(', '));
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set(submission.supported_tasks || []));

  const [uploadedFile, setUploadedFile] = useState<StoredFileRead | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setError('');
    try {
      const stored = await modelSubmissionApi.uploadFile(file);
      setUploadedFile(stored);
    } catch (err: unknown) {
      setError(errorMessage(err, 'Model file upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Model Name is required.');
      return;
    }
    if (selectedTasks.size === 0) {
      setError('Please select at least one task.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const authors = authorsStr ? authorsStr.split(',').map(s => s.trim()).filter(Boolean) : undefined;
      const tags = tagsStr ? tagsStr.split(',').map(s => s.trim()).filter(Boolean) : undefined;

      await modelSubmissionApi.updateSubmission(submission.uuid, {
        name: name.trim(),
        description: description.trim() || undefined,
        paper_title: paperTitle.trim() || undefined,
        paper_url: paperUrl.trim() || undefined,
        github_url: githubUrl.trim() || undefined,
        authors,
        publication_year: pubYear ? Number(pubYear) : undefined,
        tags,
        supported_tasks: Array.from(selectedTasks),
        file_uuid: uploadedFile ? uploadedFile.uuid : undefined,
      });

      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(errorMessage(err, 'Failed to update model proposal'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white border border-slate-200 rounded-2xl w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Edit Model Proposal</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Updating details will resubmit this model for admin review.
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 mb-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Model Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Paper Title
              </label>
              <input
                type="text"
                value={paperTitle}
                onChange={(e) => setPaperTitle(e.target.value)}
                placeholder="Full paper title"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
              Short Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of the model architecture..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Paper URL
              </label>
              <input
                type="url"
                value={paperUrl}
                onChange={(e) => setPaperUrl(e.target.value)}
                placeholder="https://arxiv.org/abs/..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                GitHub / Code URL
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Authors (comma-separated)
              </label>
              <input
                type="text"
                value={authorsStr}
                onChange={(e) => setAuthorsStr(e.target.value)}
                placeholder="Author 1, Author 2"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Publication Year
              </label>
              <input
                type="number"
                value={pubYear}
                onChange={(e) => setPubYear(e.target.value ? Number(e.target.value) : '')}
                placeholder="2024"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
              Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tagsStr}
              onChange={(e) => setTagsStr(e.target.value)}
              placeholder="transformer, attention, forecasting"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Supported Tasks */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
              Supported Tasks *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {taskConfigs.map(task => {
                const checked = selectedTasks.has(task.name);
                return (
                  <button
                    key={task.name}
                    type="button"
                    onClick={() => {
                      setSelectedTasks(prev => {
                        const next = new Set(prev);
                        if (next.has(task.name)) next.delete(task.name);
                        else next.add(task.name);
                        return next;
                      });
                    }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all text-left ${
                      checked
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700'
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      checked ? 'bg-white border-white' : 'border-slate-300'
                    }`}>
                      {checked && (
                        <svg className="h-2 w-2 text-indigo-600" viewBox="0 0 10 10" fill="none">
                          <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    {taskLabel(task.name)}
                  </button>
                );
              })}
            </div>
            {tasksLoading && <p className="text-[11px] text-slate-400 mt-1">Loading tasks…</p>}
          </div>

          {/* Model File Section */}
          <div className="border border-dashed border-slate-200 rounded-xl p-4 bg-slate-50">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <span className="text-xs font-bold text-slate-700">Model File (.py)</span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {uploadedFile 
                    ? `New file: ${uploadedFile.original_filename}`
                    : submission.file 
                    ? `Current file: ${submission.file.original_filename}` 
                    : 'No file currently attached'}
                </p>
              </div>
              <div>
                <input
                  type="file"
                  id={`edit-file-${submission.uuid}`}
                  className="hidden"
                  accept=".py"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                />
                <label
                  htmlFor={`edit-file-${submission.uuid}`}
                  className="px-3 py-1.5 bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs rounded-lg shadow-sm cursor-pointer inline-flex items-center gap-1.5 transition-all"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  {submission.file || uploadedFile ? 'Replace File' : 'Upload File'}
                </label>
              </div>
            </div>
            {uploading && (
              <p className="text-xs text-indigo-600 font-semibold mt-2">Uploading and validating new file...</p>
            )}
            {uploadedFile && (
              <p className="text-xs text-emerald-700 font-semibold mt-2">✓ Attached new file: {uploadedFile.original_filename}</p>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save & Request Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


function DeleteModelRequestModal({
  submission,
  onClose,
  onSubmitted,
}: {
  submission: ModelSubmission;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await modelSubmissionApi.requestDeletion(submission.uuid, reason.trim() || undefined);
      onSubmitted();
      onClose();
    } catch (err: unknown) {
      setError(errorMessage(err, 'Failed to raise deletion request'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center">
              <Trash2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Request Model Deletion</h3>
              <p className="text-xs text-slate-500">Model: {submission.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 mb-4 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        <p className="text-xs text-slate-600 mb-4 leading-relaxed">
          Requesting deletion will submit a removal request to the platform administrators. Once approved, this model and its benchmark entries will be removed from the public leaderboard.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
              Reason for deletion (optional)
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Model deprecated, newer version released, or benchmark results replaced..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {loading ? 'Submitting...' : 'Confirm Deletion Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


export default function AccountPage() {
  const router = useRouter();
  // Benchmark tasks come from task_metrics via GET /tasks/config, so a task an
  // admin adds is immediately selectable here.
  const { configs: taskConfigs, loading: tasksLoading } = useTaskConfigs();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [submissions, setSubmissions] = useState<DatasetSubmission[]>([]);
  const [modelSubmissions, setModelSubmissions] = useState<ModelSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'submissions' | 'submit' | 'my-models' | 'submit-model'>('overview');

  // Submit Form state
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('Energy');
  const [description, setDescription] = useState('');
  const [timeSeriesCount, setTimeSeriesCount] = useState(1);
  const [frequency, setFrequency] = useState('Hourly');
  const [variablesCount, setVariablesCount] = useState(1);
  const [content, setContent] = useState('');
  const [license, setLicense] = useState('CC-BY-4.0');
  const [citation, setCitation] = useState('');
  const [doi, setDoi] = useState('');
  const [homepage, setHomepage] = useState('');
  const [paperUrl, setPaperUrl] = useState('');
  const [authorsStr, setAuthorsStr] = useState('');
  const [pubYear, setPubYear] = useState<number>(new Date().getFullYear());
  const [tagsStr, setTagsStr] = useState('');

  // Upload file state (dataset)
  const [uploadedFile, setUploadedFile] = useState<StoredFileRead | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Model submission form state
  const [modelName, setModelName] = useState('');
  const [modelDescription, setModelDescription] = useState('');
  const [modelPaperUrl, setModelPaperUrl] = useState('');
  const [modelGithubUrl, setModelGithubUrl] = useState('');
  const [modelPaperTitle, setModelPaperTitle] = useState('');
  const [modelAuthorsStr, setModelAuthorsStr] = useState('');
  const [modelPubYear, setModelPubYear] = useState<number>(new Date().getFullYear());
  const [modelTagsStr, setModelTagsStr] = useState('');
  const [modelSelectedTasks, setModelSelectedTasks] = useState<Set<string>>(new Set());

  // Model upload file state
  const [uploadedModelFile, setUploadedModelFile] = useState<StoredFileRead | null>(null);
  const [uploadingModel, setUploadingModel] = useState(false);
  const [submittingModel, setSubmittingModel] = useState(false);
  const [modelError, setModelError] = useState('');
  const [modelSuccess, setModelSuccess] = useState('');

  // Edit / Delete model modal states
  const [editingModel, setEditingModel] = useState<ModelSubmission | null>(null);
  const [deletingModel, setDeletingModel] = useState<ModelSubmission | null>(null);

  // Bumped after a submission to refetch. A loader function called from the
  // effect body would setState synchronously on mount instead.
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey(k => k + 1);

  useEffect(() => {
    // Read the token here rather than from render state: this runs before any
    // stored value is observable during hydration.
    if (!localStorage.getItem('token')) {
      router.replace('/login');
      return;
    }

    let current = true;
    Promise.all([
      authApi.getMe(),
      api.getStats(),
      datasetSubmissionApi.getMySubmissions().catch(() => []),
      modelSubmissionApi.getMySubmissions().catch(() => []),
    ])
      .then(([profileRes, statsRes, mySubmissions, myModelSubs]) => {
        if (!current) return;
        setProfile(profileRes);
        setStats(statsRes);
        setSubmissions(mySubmissions);
        setModelSubmissions(myModelSubs);
      })
      .catch(err => {
        // A 401 already clears the session and redirects inside fetchAPI. Anything
        // else is a transient failure, and wiping localStorage here logged people
        // out whenever the API hiccuped.
        console.error('Error fetching account data:', err);
        if (current) setError(errorMessage(err, 'Could not load your account data.'));
      })
      .finally(() => { if (current) setLoading(false); });

    return () => { current = false; };
  }, [router, reloadKey]);

  const handleLogout = () => {
    clearStored();
    router.replace('/login');
  };

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setError('');
    try {
      const stored = await datasetSubmissionApi.uploadFile(file);
      setUploadedFile(stored);
    } catch (err: unknown) {
      setError(errorMessage(err, 'File upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !domain.trim()) {
      setError('Dataset Name and Domain are required.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const authors = authorsStr ? authorsStr.split(',').map(s => s.trim()).filter(Boolean) : undefined;
      const tags = tagsStr ? tagsStr.split(',').map(s => s.trim()).filter(Boolean) : undefined;

      await datasetSubmissionApi.submitProposal({
        name: name.trim(),
        domain: domain.trim(),
        description: description.trim() || undefined,
        time_series_count: Number(timeSeriesCount) || 1,
        frequency: frequency.trim(),
        variables_count: Number(variablesCount) || 1,
        content: content.trim() || undefined,
        license: license.trim() || undefined,
        citation: citation.trim() || undefined,
        doi: doi.trim() || undefined,
        homepage: homepage.trim() || undefined,
        paper_url: paperUrl.trim() || undefined,
        authors,
        publication_year: pubYear ? Number(pubYear) : undefined,
        tags,
        file_uuid: uploadedFile?.uuid,
      });

      setSuccess('Dataset proposal submitted successfully! It is now pending admin review.');
      // Reset form
      setName('');
      setDescription('');
      setContent('');
      setCitation('');
      setDoi('');
      setHomepage('');
      setPaperUrl('');
      setAuthorsStr('');
      setTagsStr('');
      setUploadedFile(null);
      setActiveTab('submissions');
      reload();
    } catch (err: unknown) {
      setError(errorMessage(err, 'Failed to submit dataset proposal.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleModelFileUpload = async (file: File) => {
    setUploadingModel(true);
    setModelError('');
    try {
      const stored = await modelSubmissionApi.uploadFile(file);
      setUploadedModelFile(stored);
    } catch (err: unknown) {
      setModelError(errorMessage(err, 'Model file upload failed'));
    } finally {
      setUploadingModel(false);
    }
  };

  const handleSubmitModelProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelName.trim()) {
      setModelError('Model Name is required.');
      return;
    }
    if (modelSelectedTasks.size === 0) {
      setModelError('Please select at least one task for this model.');
      return;
    }

    setSubmittingModel(true);
    setModelError('');
    setModelSuccess('');

    try {
      const authors = modelAuthorsStr ? modelAuthorsStr.split(',').map(s => s.trim()).filter(Boolean) : undefined;
      const tags = modelTagsStr ? modelTagsStr.split(',').map(s => s.trim()).filter(Boolean) : undefined;

      await modelSubmissionApi.submitProposal({
        name: modelName.trim(),
        description: modelDescription.trim() || undefined,
        paper_url: modelPaperUrl.trim() || undefined,
        github_url: modelGithubUrl.trim() || undefined,
        paper_title: modelPaperTitle.trim() || undefined,
        authors,
        publication_year: modelPubYear ? Number(modelPubYear) : undefined,
        tags,
        supported_tasks: Array.from(modelSelectedTasks),
        file_uuid: uploadedModelFile?.uuid,
      });

      setModelSuccess('Model proposal submitted successfully! It is now pending admin review.');
      setModelName('');
      setModelDescription('');
      setModelPaperUrl('');
      setModelGithubUrl('');
      setModelPaperTitle('');
      setModelAuthorsStr('');
      setModelTagsStr('');
      setModelSelectedTasks(new Set());
      setUploadedModelFile(null);
      setActiveTab('my-models');
      reload();
    } catch (err: unknown) {
      setModelError(errorMessage(err, 'Failed to submit model proposal.'));
    } finally {
      setSubmittingModel(false);
    }
  };

  const handleDeleteDatasetSubmission = async (uuid: string) => {
    if (!confirm('Are you sure you want to delete this dataset submission?')) return;
    try {
      await datasetSubmissionApi.deleteSubmission(uuid);
      reload();
    } catch (err: unknown) {
      alert(errorMessage(err, 'Failed to delete submission'));
    }
  };

  const handleDeleteModelSubmission = async (uuid: string) => {
    if (!confirm('Are you sure you want to delete this model submission?')) return;
    try {
      await modelSubmissionApi.deleteSubmission(uuid);
      reload();
    } catch (err: unknown) {
      alert(errorMessage(err, 'Failed to delete submission'));
    }
  };

  const handleCancelDeletion = async (uuid: string) => {
    if (!confirm('Are you sure you want to cancel this model deletion request?')) return;
    try {
      await modelSubmissionApi.cancelDeletion(uuid);
      reload();
    } catch (err: unknown) {
      alert(errorMessage(err, 'Failed to cancel deletion request'));
    }
  };

  if (loading) {

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-sm font-semibold text-slate-500">Loading profile...</span>
        </div>
      </div>
    );
  }

  const joinDate = profile?.created_at 
    ? new Date(profile.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    : '';

  return (
    <div className="min-h-screen bg-slate-50 pb-16" style={{ fontFamily: 'var(--font-inter, system-ui, sans-serif)' }}>
      {/* Header */}
      <header className="bg-[#0c1730] text-white py-4 px-6 md:px-12 flex justify-between items-center shadow-lg">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-[#0c1730] text-lg font-black shadow-md">
            T
          </Link>
          <span className="font-extrabold text-lg tracking-tight">Time Series Hub</span>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-red-600/10 hover:bg-red-600 hover:text-white text-red-400 border border-red-500/20 hover:border-red-600 rounded-xl transition-all active:scale-[0.98]"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </header>

      {/* Hero Banner */}
      <div className="bg-[#0f2042] text-white py-10 px-6 md:px-12 border-b border-slate-800">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-xl shadow-amber-400/5">
              <User className="h-8 w-8" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-black tracking-tight text-white">Welcome back, {profile?.full_name || profile?.username}!</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-[#0c1730] uppercase tracking-wider">
                  {profile?.role}
                </span>
              </div>
              <p className="text-slate-400 text-xs mt-1 flex items-center gap-1.5 font-medium">
                <Calendar className="h-3.5 w-3.5" />
                Member since {joinDate}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('submit')}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#0c1730] font-bold text-xs rounded-xl shadow-lg shadow-amber-500/10 active:scale-[0.98] transition-all flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Upload Dataset
            </button>
            <button
              onClick={() => setActiveTab('submit-model')}
              className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-500/10 active:scale-[0.98] transition-all flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Upload Model
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="max-w-6xl mx-auto mt-8 flex gap-3 border-b border-slate-800 pb-0">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-3 px-4 font-bold text-xs transition-all border-b-2 ${
              activeTab === 'overview'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Overview & Metrics
          </button>
          <button
            onClick={() => setActiveTab('submissions')}
            className={`pb-3 px-4 font-bold text-xs transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'submissions'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            My Datasets
            {submissions.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-300">
                {submissions.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('submit')}
            className={`pb-3 px-4 font-bold text-xs transition-all border-b-2 flex items-center gap-1.5 ${
              activeTab === 'submit'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Submit Dataset
          </button>
          <button
            onClick={() => setActiveTab('my-models')}
            className={`pb-3 px-4 font-bold text-xs transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'my-models'
                ? 'border-indigo-400 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            My Models
            {modelSubmissions.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-300">
                {modelSubmissions.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('submit-model')}
            className={`pb-3 px-4 font-bold text-xs transition-all border-b-2 flex items-center gap-1.5 ${
              activeTab === 'submit-model'
                ? 'border-indigo-400 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Submit Model
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-6 md:px-12 mt-8">
        
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Award className="h-4.5 w-4.5 text-amber-500" />
                  Profile Credentials
                </h3>
                <div className="mt-4 space-y-3">
                  {([
                    ['Full Name', profile?.full_name],
                    ['Username', profile?.username],
                    ['Email', profile?.email],
                    ['Phone', profile?.phone],
                    ['Educational Qualification', profile?.education],
                    ['Access Rights', profile ? `${profile.role} permissions` : null],
                  ] as [string, string | null | undefined][])
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                      <div key={label}>
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{label}</span>
                        <p className="text-sm font-semibold text-slate-800 mt-0.5 break-words">{value}</p>
                      </div>
                    ))}

                  {(profile?.linkedin_url || profile?.github_url) && (
                    <div className="flex flex-wrap gap-3 pt-1">
                      {profile?.linkedin_url && (
                        <a href={profile.linkedin_url} target="_blank" rel="noreferrer"
                          className="text-[11px] font-bold text-amber-600 hover:text-amber-700 flex items-center gap-1.5">
                          <LinkIcon className="h-3 w-3" /> LinkedIn
                        </a>
                      )}
                      {profile?.github_url && (
                        <a href={profile.github_url} target="_blank" rel="noreferrer"
                          className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1.5">
                          <LinkIcon className="h-3 w-3" /> GitHub
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-slate-400">
                <Clock className="h-4 w-4" />
                <span className="text-[10px] font-semibold uppercase tracking-wider">Status: Active User</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm md:col-span-2">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4">
                <Activity className="h-4.5 w-4.5 text-amber-500" />
                Benchmark Platform Analytics
              </h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 text-center">
                  <div className="text-2xl font-black text-slate-900">{stats?.models_count || 0}</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Models Tested</div>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 text-center">
                  <div className="text-2xl font-black text-slate-900">{stats?.datasets_count || 0}</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Published Datasets</div>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 text-center">
                  <div className="text-2xl font-black text-slate-900">{submissions.length}</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">My Submissions</div>
                </div>
              </div>
              <div className="mt-6 p-4 rounded-xl bg-amber-500/5 border border-amber-500/10 flex gap-3.5">
                <Sparkles className="h-5 w-5 text-amber-500 shrink-0 mt-0.5 animate-pulse" />
                <div>
                  <h4 className="text-xs font-bold text-slate-800">Dataset Submissions Protocol</h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    You can contribute new time series datasets to the open leaderboard directory. Submissions undergo checksum verification and duplicate detection before admin review.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MY SUBMISSIONS */}
        {activeTab === 'submissions' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-black text-slate-900">My Dataset Submissions</h3>
                <p className="text-xs text-slate-500 mt-0.5">Track review status & metadata for datasets you contributed</p>
              </div>
              <button
                onClick={() => setActiveTab('submit')}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#0c1730] font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Submit New Dataset
              </button>
            </div>

            {submissions.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                <UploadCloud className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-700">No submissions yet</h4>
                <p className="text-xs text-slate-400 mt-1">Contribute a new time series dataset proposal for admin verification.</p>
                <button
                  onClick={() => setActiveTab('submit')}
                  className="mt-4 px-4 py-2 bg-amber-500 text-[#0c1730] font-bold text-xs rounded-xl shadow-sm hover:bg-amber-400 transition-all"
                >
                  Create Dataset Proposal
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {submissions.map((sub) => (
                  <div key={sub.uuid} className="border border-slate-200 rounded-2xl p-5 hover:border-slate-300 transition-all bg-white">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <h4 className="text-base font-extrabold text-slate-900">{sub.name}</h4>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            {sub.domain}
                          </span>
                          {/* Status Badge */}
                          {sub.approval_status === 'pending' && (
                            <>
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center gap-1">
                                <Clock3 className="h-3 w-3" /> Pending Review
                              </span>
                              <button
                                onClick={() => handleDeleteDatasetSubmission(sub.uuid)}
                                title="Delete Pending Proposal"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors ml-auto"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          {sub.approval_status === 'approved' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Approved & Published
                            </span>
                          )}
                          {sub.approval_status === 'rejected' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80 flex items-center gap-1">
                              <XCircle className="h-3 w-3" /> Rejected
                            </span>
                          )}
                        </div>
                        {sub.description && (
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{sub.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-3 font-medium">
                          <span>Freq: {sub.frequency}</span>
                          <span>•</span>
                          <span>Vars: {sub.variables_count}</span>
                          <span>•</span>
                          <span>Series: {sub.time_series_count}</span>
                          {sub.license && (
                            <>
                              <span>•</span>
                              <span>License: {sub.license}</span>
                            </>
                          )}
                          {sub.doi && (
                            <>
                              <span>•</span>
                              <span>DOI: {sub.doi}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* File Info & Download */}
                      {sub.file && (
                        <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3 text-xs shrink-0 max-w-xs flex flex-col justify-between">
                          <div>
                            <div className="font-bold text-slate-700 truncate flex items-center gap-1.5">
                              <FileText className="h-4 w-4 text-amber-500 shrink-0" />
                              {sub.file.original_filename}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1 space-y-0.5 font-mono">
                              <div>Size: {(sub.file.file_size_bytes / (1024 * 1024)).toFixed(2)} MB</div>
                              <div className="truncate">SHA-256: {sub.file.checksum_sha256.slice(0, 16)}...</div>
                            </div>
                          </div>
                          <a
                            href={fileApi.getDownloadUrl(sub.file.uuid)}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2.5 text-[11px] font-bold text-amber-600 hover:text-amber-700 flex items-center gap-1.5 pt-2 border-t border-slate-200/60"
                          >
                            <Download className="h-3.5 w-3.5" /> Download Dataset File
                          </a>
                        </div>
                      )}
                    </div>


                    {/* Admin rejection note */}
                    {sub.approval_status === 'rejected' && sub.admin_notes && (
                      <div className="mt-4 p-3 bg-rose-50 border border-rose-200/70 rounded-xl text-xs text-rose-800">
                        <strong className="font-bold">Admin Rejection Note:</strong> {sub.admin_notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SUBMIT NEW DATASET */}
        {activeTab === 'submit' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm max-w-4xl mx-auto">
            <div className="mb-6">
              <h3 className="text-xl font-extrabold text-slate-900">Submit New Dataset Proposal</h3>
              <p className="text-xs text-slate-500 mt-1">
                Upload your dataset file, specify metadata, and write rich guide documentation.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 mb-5 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
                <AlertCircle className="h-4.5 w-4.5 text-red-500 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            {success && (
              <div className="flex items-start gap-2.5 mb-5 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-700">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500 shrink-0 mt-0.5" />
                <p>{success}</p>
              </div>
            )}

            <form onSubmit={handleSubmitProposal} className="space-y-6">
              
              {/* File Upload Storage Box */}
              <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center hover:border-amber-400 bg-slate-50/50 transition-colors">
                <UploadCloud className="h-10 w-10 text-amber-500 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-800">Upload Dataset File</h4>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  Supported formats: .csv, .parquet, .zip, .tar.gz, .h5, .npz (Max size: 500 MB)
                </p>

                <input
                  type="file"
                  id="dataset-file-input"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                />

                <label
                  htmlFor="dataset-file-input"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#0c1730] font-bold text-xs rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-1.5 transition-all"
                >
                  <FileText className="h-4 w-4" />
                  Select Dataset File
                </label>

                {uploading && (
                  <div className="mt-4 flex items-center justify-center gap-2 text-xs text-amber-600 font-semibold">
                    <svg className="animate-spin h-4 w-4 text-amber-500" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Streaming file & generating SHA-256 checksum...
                  </div>
                )}

                {uploadedFile && (
                  <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 text-left max-w-md mx-auto">
                    <div className="flex items-center gap-2 font-bold">
                      <FileCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                      File Uploaded & Validated
                    </div>
                    <div className="mt-1 text-[11px] space-y-0.5 text-emerald-700">
                      <div>Name: {uploadedFile.original_filename}</div>
                      <div>Size: {(uploadedFile.file_size_bytes / (1024 * 1024)).toFixed(2)} MB</div>
                      <div className="font-mono text-[10px] truncate">SHA-256: {uploadedFile.checksum_sha256}</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Basic Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Dataset Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Weather-US-Hourly"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Domain *
                  </label>
                  <input
                    type="text"
                    required
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="e.g. Weather, Energy, Economics"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Frequency
                  </label>
                  <input
                    type="text"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                    placeholder="e.g. Hourly, 10 min, Daily"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Variables Count
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={variablesCount}
                    onChange={(e) => setVariablesCount(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Time Series Count
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={timeSeriesCount}
                    onChange={(e) => setTimeSeriesCount(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Summary of the dataset features, recording period, and sensors..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Research Metadata Section */}
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3">
                  <Book className="h-4 w-4 text-amber-500" />
                  Academic & Research Metadata
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      License
                    </label>
                    <input
                      type="text"
                      value={license}
                      onChange={(e) => setLicense(e.target.value)}
                      placeholder="e.g. CC-BY-4.0, MIT"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      DOI
                    </label>
                    <input
                      type="text"
                      value={doi}
                      onChange={(e) => setDoi(e.target.value)}
                      placeholder="e.g. 10.1016/j.artint.2021.103500"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      Homepage URL
                    </label>
                    <input
                      type="url"
                      value={homepage}
                      onChange={(e) => setHomepage(e.target.value)}
                      placeholder="https://..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      Paper Link
                    </label>
                    <input
                      type="url"
                      value={paperUrl}
                      onChange={(e) => setPaperUrl(e.target.value)}
                      placeholder="https://arxiv.org/abs/..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      Authors (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={authorsStr}
                      onChange={(e) => setAuthorsStr(e.target.value)}
                      placeholder="John Doe, Jane Smith"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      Publication Year
                    </label>
                    <input
                      type="number"
                      value={pubYear}
                      onChange={(e) => setPubYear(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                    BibTeX / Citation Text
                  </label>
                  <textarea
                    rows={2}
                    value={citation}
                    onChange={(e) => setCitation(e.target.value)}
                    placeholder="@article{...}"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Rich Documentation Tiptap Editor */}
              <div className="pt-4 border-t border-slate-200">
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Detailed Dataset Guide & Page Content
                </label>
                <TiptapEditor
                  content={content}
                  onChange={(html) => setContent(html)}
                  placeholder="Write full dataset guide, feature descriptions, benchmark protocols, LaTeX equations..."
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-[#0c1730] font-bold text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-[#0c1730]" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Submitting Proposal...
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-5 w-5" />
                    Submit Dataset for Admin Review
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: MY MODELS */}
        {activeTab === 'my-models' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-black text-slate-900">My Model Submissions</h3>
                <p className="text-xs text-slate-500 mt-0.5">Track review status for models you contributed to the leaderboard</p>
              </div>
              <button
                onClick={() => setActiveTab('submit-model')}
                className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Submit New Model
              </button>
            </div>

            {modelSubmissions.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                <UploadCloud className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-700">No model submissions yet</h4>
                <p className="text-xs text-slate-400 mt-1">Contribute a new model to the open leaderboard for admin review.</p>
                <button
                  onClick={() => setActiveTab('submit-model')}
                  className="mt-4 px-4 py-2 bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-indigo-400 transition-all"
                >
                  Submit a Model
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {modelSubmissions.map((sub) => (
                  <div key={sub.uuid} className="border border-slate-200 rounded-2xl p-5 hover:border-slate-300 transition-all bg-white">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h4 className="text-base font-extrabold text-slate-900">{sub.name}</h4>
                          {sub.paper_title && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                              {sub.paper_title}
                            </span>
                          )}
                          {sub.approval_status === 'pending' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center gap-1">
                              <Clock3 className="h-3 w-3" /> Pending Review
                            </span>
                          )}
                          {sub.approval_status === 'approved' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Approved
                            </span>
                          )}
                          {sub.approval_status === 'rejected' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80 flex items-center gap-1">
                              <XCircle className="h-3 w-3" /> Rejected
                            </span>
                          )}
                          {sub.approval_status === 'deletion_requested' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3 text-amber-600" /> Deletion Requested
                            </span>
                          )}
                        </div>
                        {sub.description && (
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{sub.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-3 font-medium">
                          {sub.publication_year && <span>Year: {sub.publication_year}</span>}
                          {sub.authors && sub.authors.length > 0 && (
                            <><span>•</span><span>By: {sub.authors.join(', ')}</span></>
                          )}
                          {sub.supported_tasks && sub.supported_tasks.length > 0 && (
                            <><span>•</span><span>Tasks: {sub.supported_tasks.map(taskLabel).join(', ')}</span></>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {sub.paper_url && (
                            <a href={sub.paper_url} target="_blank" rel="noreferrer" className="text-[11px] text-amber-600 underline flex items-center gap-1 font-semibold">
                              <LinkIcon className="h-3 w-3" /> Paper
                            </a>
                          )}
                          {sub.github_url && (
                            <a href={sub.github_url} target="_blank" rel="noreferrer" className="text-[11px] text-indigo-600 underline flex items-center gap-1 font-semibold">
                              <LinkIcon className="h-3 w-3" /> Code
                            </a>
                          )}
                        </div>
                      </div>

                      {/* File Info & Download */}
                      {sub.file && (
                        <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3 text-xs shrink-0 max-w-xs flex flex-col justify-between">
                          <div>
                            <div className="font-bold text-slate-700 truncate flex items-center gap-1.5">
                              <FileText className="h-4 w-4 text-indigo-500 shrink-0" />
                              {sub.file.original_filename}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1 space-y-0.5 font-mono">
                              <div>Size: {(sub.file.file_size_bytes / (1024 * 1024)).toFixed(2)} MB</div>
                              <div className="truncate">SHA-256: {sub.file.checksum_sha256.slice(0, 16)}...</div>
                            </div>
                          </div>
                          <a
                            href={fileApi.getDownloadUrl(sub.file.uuid)}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2.5 text-[11px] font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1.5 pt-2 border-t border-slate-200/60"
                          >
                            <Download className="h-3.5 w-3.5" /> Download Model File
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Action buttons bar */}
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100 flex-wrap">
                      <button
                        onClick={() => setEditingModel(sub)}
                        className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl border border-indigo-200 transition-all flex items-center gap-1.5"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Model
                      </button>

                      {sub.approval_status === 'approved' && (
                        <button
                          onClick={() => setDeletingModel(sub)}
                          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 transition-all flex items-center gap-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Request Deletion
                        </button>
                      )}

                      {sub.approval_status === 'deletion_requested' && (
                        <button
                          onClick={() => handleCancelDeletion(sub.uuid)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition-all flex items-center gap-1.5"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Cancel Deletion Request
                        </button>
                      )}

                      {sub.approval_status === 'pending' && (
                        <button
                          onClick={() => handleDeleteModelSubmission(sub.uuid)}
                          className="px-3 py-1.5 bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 font-bold text-xs rounded-xl border border-slate-200 hover:border-rose-200 transition-all flex items-center gap-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete Proposal
                        </button>
                      )}
                    </div>

                    {sub.approval_status === 'deletion_requested' && (
                      <div className="mt-3 p-3 bg-amber-50 border border-amber-200/80 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Deletion Request Pending Review:</strong> An administrator has been notified to review and remove this model from the leaderboard.
                        </div>
                      </div>
                    )}

                    {sub.approval_status === 'rejected' && sub.admin_notes && (
                      <div className="mt-4 p-3 bg-rose-50 border border-rose-200/70 rounded-xl text-xs text-rose-800">
                        <strong className="font-bold">Admin Rejection Note:</strong> {sub.admin_notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: SUBMIT NEW MODEL */}
        {activeTab === 'submit-model' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm max-w-4xl mx-auto">
            <div className="mb-6">
              <h3 className="text-xl font-extrabold text-slate-900">Submit New Model Proposal</h3>
              <p className="text-xs text-slate-500 mt-1">
                Upload your model weights, specify metadata, and submit for admin review to be listed on the leaderboard.
              </p>
            </div>

            {modelError && (
              <div className="flex items-start gap-2.5 mb-5 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
                <AlertCircle className="h-4.5 w-4.5 text-red-500 shrink-0 mt-0.5" />
                <p>{modelError}</p>
              </div>
            )}

            {modelSuccess && (
              <div className="flex items-start gap-2.5 mb-5 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-700">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500 shrink-0 mt-0.5" />
                <p>{modelSuccess}</p>
              </div>
            )}

            <form onSubmit={handleSubmitModelProposal} className="space-y-6">

              {/* Model File Upload Box */}
              <div className="border-2 border-dashed border-indigo-200 rounded-2xl p-6 text-center hover:border-indigo-400 bg-indigo-50/20 transition-colors">
                <UploadCloud className="h-10 w-10 text-indigo-500 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-800">Upload Model File (.py)</h4>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  Python model file only (e.g. <code className="bg-slate-100 px-1 rounded font-mono">TimesNet.py</code>, <code className="bg-slate-100 px-1 rounded font-mono">PatchTST.py</code>). Max 500 MB.
                </p>

                <input
                  type="file"
                  id="model-file-input"
                  className="hidden"
                  accept=".py"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleModelFileUpload(e.target.files[0]);
                    }
                  }}
                />

                <label
                  htmlFor="model-file-input"
                  className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-1.5 transition-all"
                >
                  <FileText className="h-4 w-4" />
                  Select Model File
                </label>

                {uploadingModel && (
                  <div className="mt-4 flex items-center justify-center gap-2 text-xs text-indigo-600 font-semibold">
                    <svg className="animate-spin h-4 w-4 text-indigo-500" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Streaming model file & generating SHA-256 checksum...
                  </div>
                )}

                {uploadedModelFile && (
                  <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 text-left max-w-md mx-auto">
                    <div className="flex items-center gap-2 font-bold">
                      <FileCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                      Model File Uploaded & Validated
                    </div>
                    <div className="mt-1 text-[11px] space-y-0.5 text-emerald-700">
                      <div>Name: {uploadedModelFile.original_filename}</div>
                      <div>Size: {(uploadedModelFile.file_size_bytes / (1024 * 1024)).toFixed(2)} MB</div>
                      <div className="font-mono text-[10px] truncate">SHA-256: {uploadedModelFile.checksum_sha256}</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Core fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Model Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    placeholder="e.g. TimesNet, PatchTST"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Paper Title
                  </label>
                  <input
                    type="text"
                    value={modelPaperTitle}
                    onChange={(e) => setModelPaperTitle(e.target.value)}
                    placeholder="Full paper title"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={modelDescription}
                  onChange={(e) => setModelDescription(e.target.value)}
                  placeholder="Brief description of the model architecture, key contributions..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Paper URL
                  </label>
                  <input
                    type="url"
                    value={modelPaperUrl}
                    onChange={(e) => setModelPaperUrl(e.target.value)}
                    placeholder="https://arxiv.org/abs/..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    GitHub / Code URL
                  </label>
                  <input
                    type="url"
                    value={modelGithubUrl}
                    onChange={(e) => setModelGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Research Metadata */}
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3">
                  <Book className="h-4 w-4 text-indigo-500" />
                  Research Metadata
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      Authors (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={modelAuthorsStr}
                      onChange={(e) => setModelAuthorsStr(e.target.value)}
                      placeholder="John Doe, Jane Smith"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      Publication Year
                    </label>
                    <input
                      type="number"
                      value={modelPubYear}
                      onChange={(e) => setModelPubYear(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      Tags (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={modelTagsStr}
                      onChange={(e) => setModelTagsStr(e.target.value)}
                      placeholder="transformer, attention, forecasting"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Supported Tasks — checkbox grid */}
                <div className="pt-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-2 uppercase tracking-wider">
                    Supported Tasks <span className="text-rose-500">*</span>
                    <span className="ml-2 font-normal normal-case text-slate-400">(select all that apply)</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {taskConfigs.map(task => {
                      const checked = modelSelectedTasks.has(task.name);
                      return (
                        <button
                          key={task.name}
                          type="button"
                          onClick={() => {
                            setModelSelectedTasks(prev => {
                              const next = new Set(prev);
                              if (next.has(task.name)) next.delete(task.name);
                              else next.add(task.name);
                              return next;
                            });
                          }}
                          className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all text-left ${
                            checked
                              ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700'
                          }`}
                        >
                          <span className={`h-4 w-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                            checked ? 'bg-white border-white' : 'border-slate-300'
                          }`}>
                            {checked && (
                              <svg className="h-2.5 w-2.5 text-indigo-600" viewBox="0 0 10 10" fill="none">
                                <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                          </span>
                          {taskLabel(task.name)}
                        </button>
                      );
                    })}
                  </div>
                  {tasksLoading && (
                    <p className="text-[11px] text-slate-400 mt-1.5 font-medium">Loading tasks…</p>
                  )}
                  {!tasksLoading && taskConfigs.length === 0 && (
                    <p className="text-[11px] text-rose-600 mt-1.5 font-medium">
                      Could not load the benchmark tasks. Reload the page and try again.
                    </p>
                  )}
                  {!tasksLoading && taskConfigs.length > 0 && modelSelectedTasks.size === 0 && (
                    <p className="text-[11px] text-amber-600 mt-1.5 font-medium">⚠ Please select at least one task before submitting.</p>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submittingModel}
                className="w-full py-3.5 bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submittingModel ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Submitting Model Proposal...
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-5 w-5" />
                    Submit Model for Admin Review
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Edit Model Modal */}
        {editingModel && (
          <EditModelModal
            submission={editingModel}
            taskConfigs={taskConfigs}
            tasksLoading={tasksLoading}
            onClose={() => setEditingModel(null)}
            onSaved={() => {
              reload();
            }}
          />
        )}

        {/* Delete Model Request Modal */}
        {deletingModel && (
          <DeleteModelRequestModal
            submission={deletingModel}
            onClose={() => setDeletingModel(null)}
            onSubmitted={() => {
              reload();
            }}
          />
        )}

      </div>
    </div>
  );
}
