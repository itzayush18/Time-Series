'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Users, Plus, Trash2, X, Loader2, CheckCircle, AlertCircle,
  Shield, ShieldCheck, User, Eye, EyeOff
} from 'lucide-react';
import { adminApi, AdminUser } from '@/services/api';

function RoleBadge({ role }: { role: string }) {
  return role === 'superadmin' ? (
    <span className="flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200">
      <ShieldCheck className="h-2.5 w-2.5" /> Superadmin
    </span>
  ) : (
    <span className="flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0c1730]/5 text-[#0c1730] border border-[#0c1730]/20">
      <Shield className="h-2.5 w-2.5" /> Admin
    </span>
  );
}

interface CreateModalProps {
  onClose: () => void;
  onCreated: (user: AdminUser) => void;
}

function CreateUserModal({ onClose, onCreated }: CreateModalProps) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [role, setRole] = useState<'admin' | 'superadmin'>('admin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !email.trim() || !password.trim()) {
      setError('All fields are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const user = await adminApi.createUser({ username, email, password, role });
      onCreated(user);
      onClose();
    } catch (err: any) {
      setError('Failed to create user. Username or email may already be taken.');
    } finally {
      setLoading(false);
    }
  };

  return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-xl">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-slate-900">Add Admin User</h2>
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

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Username</label>
              <input type="text" value={username} onChange={e => setUsername(e.target.value)} placeholder="username"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@example.com"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Password</label>
              <div className="relative">
                <input type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 pr-10 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all" />
                <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Role</label>
              <div className="flex gap-2">
                {(['admin', 'superadmin'] as const).map(r => (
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
                {loading ? 'Creating...' : 'Create User'}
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
  const [currentUsername, setCurrentUsername] = useState('');
  const [togglingId, setTogglingId] = useState<number | null>(null);

  useEffect(() => {
    setCurrentUsername(localStorage.getItem('admin_username') || '');
    adminApi.listUsers()
      .then(setUsers)
      .catch(() => setError('Failed to load users. Superadmin access required.'))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (user: AdminUser) => {
    if (!confirm(`Delete admin "${user.username}"? This cannot be undone.`)) return;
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
          onCreated={user => setUsers(u => [...u, user])}
        />
      )}

      <div className="space-y-5 max-w-3xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Admin Users</h1>
            <p className="text-sm text-slate-500 mt-1">Manage admin accounts. Only superadmins can access this page.</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold active:scale-[0.98] transition-all shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Add Admin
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
                  <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider hidden sm:table-cell">Email</th>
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
                              {user.username}
                              {isSelf && <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">You</span>}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        <span className="text-xs text-slate-500">{user.email}</span>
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
