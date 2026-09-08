'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Plus, Trash2, X, Loader2, CheckCircle, AlertCircle,
  Shield, ShieldCheck, User, Mail, GraduationCap
} from 'lucide-react';
import { adminApi, AdminUser, errorMessage } from '@/services/api';
import { useStored } from '@/lib/stored';
import {
  PasswordField, ProfileFields, ProfileDraft, emptyProfile, profilePayload, passwordIsStrong,
} from '@/components/AccountFields';

const ROLES = ['user', 'admin', 'superadmin'] as const;
type Role = typeof ROLES[number];

function RoleBadge({ role }: { role: string }) {
  const style = {
    superadmin: 'bg-amber-50 text-amber-600 border-amber-200',
    admin: 'bg-[#0c1730]/5 text-[#0c1730] border-[#0c1730]/20',
    user: 'bg-slate-50 text-slate-500 border-slate-200',
  }[role] ?? 'bg-slate-50 text-slate-500 border-slate-200';
  const Icon = role === 'superadmin' ? ShieldCheck : role === 'admin' ? Shield : User;
  return (
    <span className={`flex items-center gap-1.5 w-fit text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize ${style}`}>
      <Icon className="h-2.5 w-2.5" /> {role}
    </span>
  );
}

interface CreateModalProps {
  onClose: () => void;
  onCreated: (user: AdminUser) => void;
}

function CreateUserModal({ onClose, onCreated }: CreateModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<ProfileDraft>(emptyProfile);
  const [role, setRole] = useState<Role>('user');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordIsStrong(password)) {
      setError('The password does not meet every requirement listed under the field.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const user = await adminApi.createUser({
        username: username.trim(),
        password,
        role,
        ...profilePayload(profile),
      });
      onCreated(user);
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Failed to create the account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 shadow-xl my-8">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-slate-900">Add Account</h2>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all">
              <X className="h-4 w-4" />
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5 mb-4">
              <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
              <p className="text-xs text-red-600">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wider">Username</label>
              <input type="text" required minLength={3} value={username} onChange={e => setUsername(e.target.value)} placeholder="username"
                className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10 transition-all" />
            </div>

            <PasswordField value={password} onChange={setPassword} showRules />

            {/* Same fields as public signup — an admin-created account is not a
                second-class record with half a profile. */}
            <ProfileFields value={profile} onChange={setProfile} />

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wider">Role</label>
              <div className="flex gap-2">
                {ROLES.map(r => (
                  <button key={r} type="button" onClick={() => setRole(r)}
                    className={`flex-1 py-2.5 rounded-lg text-sm font-semibold border transition-all capitalize ${
                      role === r
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 py-2 rounded-lg text-sm font-semibold border border-slate-200 text-slate-500 hover:text-slate-700 hover:border-slate-300 transition-all">
                Cancel
              </button>
              <button type="submit" disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-white active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm">
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                {loading ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      </div>
  );
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const currentUsername = useStored('admin_username') ?? '';
  const [togglingId, setTogglingId] = useState<number | null>(null);

  useEffect(() => {
    adminApi.listUsers()
      .then(setUsers)
      .catch(() => setError('Failed to load users. Superadmin access required.'))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (user: AdminUser) => {
    if (!confirm(`Delete "${user.username}"? This cannot be undone.`)) return;
    setDeletingId(user.id);
    try {
      await adminApi.deleteUser(user.id);
      setUsers(u => u.filter(x => x.id !== user.id));
    } catch {
      alert('Failed to delete user.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleActive = async (user: AdminUser) => {
    setTogglingId(user.id);
    try {
      const updated = await adminApi.updateUser(user.id, { is_active: !user.is_active });
      setUsers(u => u.map(x => x.id === user.id ? updated : x));
    } catch {
      alert('Failed to update user status.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <AdminLayout>
      {showCreate && (
        <CreateUserModal
          onClose={() => setShowCreate(false)}
          onCreated={user => setUsers(u => [user, ...u])}
        />
      )}

      <div className="space-y-5 max-w-5xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Accounts</h1>
            <p className="text-sm text-slate-500 mt-1">Every account on the platform, users included. Only superadmins can access this page.</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold active:scale-[0.98] transition-all shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Add Account
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">User</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider hidden lg:table-cell">Contact</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">Role</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider hidden md:table-cell">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map(user => {
                  const isSelf = user.username === currentUsername;
                  return (
                    <tr key={user.id} className={`transition-colors ${!user.is_active ? 'opacity-50' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 shrink-0">
                            <User className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                              {user.full_name || user.username}
                              {isSelf && <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">You</span>}
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono">@{user.username}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 hidden lg:table-cell">
                        <div className="space-y-0.5">
                          {user.email && (
                            <p className="text-xs text-slate-600 flex items-center gap-1.5">
                              <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                              {user.email}
                            </p>
                          )}
                          {user.education && (
                            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                              <GraduationCap className="h-3 w-3 shrink-0" />
                              {user.education}
                            </p>
                          )}
                          {!user.email && !user.education && (
                            <span className="text-[11px] text-slate-300">— not provided</span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <RoleBadge role={user.role} />
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <span className={`text-xs font-semibold ${user.is_active ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {user.is_active ? '● Active' : '○ Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          {!isSelf && (
                            <>
                              <button
                                onClick={() => handleToggleActive(user)}
                                disabled={togglingId === user.id}
                                title={user.is_active ? 'Deactivate' : 'Activate'}
                                className="p-1.5 rounded-md text-slate-400 hover:text-amber-500 hover:bg-amber-50 transition-all disabled:opacity-60"
                              >
                                {togglingId === user.id
                                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  : user.is_active
                                  ? <CheckCircle className="h-3.5 w-3.5 text-amber-500" />
                                  : <CheckCircle className="h-3.5 w-3.5 opacity-40" />
                                }
                              </button>
                              <button
                                onClick={() => handleDelete(user)}
                                disabled={deletingId === user.id}
                                title="Delete user"
                                className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all disabled:opacity-60"
                              >
                                {deletingId === user.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
