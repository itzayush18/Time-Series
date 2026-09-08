'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, User, AlertCircle, LogIn, UserPlus, Eye, EyeOff } from 'lucide-react';
import { authApi, errorMessage, TokenResponse } from '@/services/api';
import { setStored } from '@/lib/stored';
import {
  PasswordField, ProfileFields, ProfileDraft, emptyProfile, profilePayload, passwordIsStrong,
} from '@/components/AccountFields';
import Link from 'next/link';

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Default to 'user' tab, check if user was redirected for admin
  const defaultTab = searchParams.get('mode') === 'admin' ? 'admin' : 'user';

  const [activeTab, setActiveTab] = useState<'user' | 'admin'>(defaultTab);
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [profile, setProfile] = useState<ProfileDraft>(emptyProfile);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Check if already logged in
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    if (token) {
      if (role === 'admin' || role === 'superadmin') {
        router.replace('/admin');
      } else {
        router.replace('/account');
      }
    }
  }, [router]);

  const resetForm = () => {
    setError('');
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setProfile(emptyProfile);
  };

  const handleTabChange = (tab: 'user' | 'admin') => {
    setActiveTab(tab);
    setIsRegister(false);
    resetForm();
  };

  // Registering issues a token, so a new account lands on its dashboard instead
  // of being sent back to the sign-in form to retype what it just chose.
  const startSession = (res: TokenResponse) => {
    // setStored, not localStorage.setItem: the sidebars read these through
    // useStored and a raw write is invisible to React.
    setStored('token', res.access_token);
    setStored('username', res.username);
    setStored('role', res.role);

    if (res.role === 'admin' || res.role === 'superadmin') {
      setStored('admin_token', res.access_token);
      setStored('admin_username', res.username);
      setStored('admin_role', res.role);
      router.replace('/admin');
    } else {
      router.replace('/account');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Username and password are required.');
      return;
    }

    if (isRegister) {
      if (!passwordIsStrong(password)) {
        setError('Please choose a password that meets every requirement listed below the field.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    setError('');

    try {
      const res = isRegister
        ? await authApi.register({ username: username.trim(), password, ...profilePayload(profile) })
        : await authApi.login(username.trim(), password, activeTab === 'admin');
      startSession(res);
    } catch (err) {
      console.error(err);
      setError(errorMessage(
        err,
        isRegister
          ? 'Registration failed. Please try again.'
          : 'Authentication failed. Please check your credentials and try again.',
      ));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`relative w-full ${isRegister ? 'max-w-2xl' : 'max-w-md'} transition-all`}>
      {/* Glow Effects */}
      <div className="absolute -top-16 -left-16 w-32 h-32 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -right-16 w-32 h-32 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />

      {/* Logo Header */}
      <div className="flex flex-col items-center mb-8">
        <Link href="/" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 text-[#0c1730] text-2xl font-black shadow-xl shadow-amber-500/10 mb-4 hover:scale-105 transition-transform">
          T
        </Link>
        <h1 className="text-2xl font-black text-white tracking-tight">Time Series Hub</h1>
        <p className="text-xs font-bold text-amber-400/80 tracking-wider uppercase mt-1">Model & Leaderboard Directory</p>
      </div>

      {/* Card */}
      <div className="bg-white/95 backdrop-blur-md border border-slate-200/50 rounded-3xl p-8 shadow-2xl">

        {/* Tabs — sign-in only; registration always creates a standard account */}
        {!isRegister && (
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => handleTabChange('user')}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                activeTab === 'user'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              User Account
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('admin')}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                activeTab === 'admin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              Admin Portal
            </button>
          </div>
        )}

        <div className="mb-6">
          <h2 className="text-xl font-extrabold text-slate-950">
            {isRegister ? 'Create Your Account' : activeTab === 'user' ? 'Sign In' : 'Admin Authorization'}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {isRegister
              ? 'Tell us who you are. Your name and qualifications are shown to admins reviewing your dataset and model submissions.'
              : activeTab === 'user'
                ? 'Enter details to access your personal dashboard.'
                : 'Access supervisor settings & manage leaderboard content.'}
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 mb-5 bg-red-50 border border-red-200/80 rounded-xl px-4 py-3">
            <AlertCircle className="h-4.5 w-4.5 text-red-500 shrink-0 mt-0.5" />
            <p className="text-xs font-medium text-red-700 leading-normal">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Username */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wider">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="username"
                placeholder="Enter username"
                className="w-full bg-slate-50/80 border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10 transition-all"
              />
            </div>
          </div>

          {isRegister ? (
            <>
              <PasswordField value={password} onChange={setPassword} showRules />
              <PasswordField label="Confirm Password" value={confirmPassword} onChange={setConfirmPassword} />
              {confirmPassword && password !== confirmPassword && (
                <p className="text-[11px] font-medium text-red-600">Passwords do not match.</p>
              )}

              <div className="pt-2 border-t border-slate-200 space-y-4">
                <ProfileFields value={profile} onChange={setProfile} />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-xl pl-10 pr-10 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(v => !v)}
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showLoginPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm shadow-lg shadow-amber-600/10 active:scale-[0.99] transition-all disabled:opacity-60 disabled:cursor-not-allowed mt-4"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Processing...
              </span>
            ) : isRegister ? (
              <>
                <UserPlus className="h-4.5 w-4.5" />
                Create Account & Continue
              </>
            ) : (
              <>
                <LogIn className="h-4.5 w-4.5" />
                Sign In
              </>
            )}
          </button>
        </form>

        {/* Toggle between register & sign-in for standard users */}
        {(activeTab === 'user' || isRegister) && (
          <div className="text-center mt-6">
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                resetForm();
              }}
              className="text-xs font-semibold text-amber-600 hover:text-amber-500 hover:underline transition-colors"
            >
              {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
            </button>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-white/50 mt-6 font-semibold tracking-wide flex items-center justify-center gap-1.5">
        <span>Time Series Leaderboard Dashboard</span>
        <span className="h-1 w-1 bg-white/30 rounded-full" />
        <Link href="/" className="hover:text-white transition-colors">Go Home</Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div 
      className="min-h-screen flex items-center justify-center p-4" 
      style={{ 
        fontFamily: 'var(--font-inter, system-ui, sans-serif)',
        background: 'radial-gradient(circle at 10% 20%, rgb(12, 23, 48) 0%, rgb(17, 34, 71) 90%)'
      }}
    >
      <Suspense fallback={
        <div className="flex flex-col items-center gap-3 text-white">
          <svg className="animate-spin h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-xs font-semibold text-slate-400">Loading form...</span>
        </div>
      }>
        <LoginPageInner />
      </Suspense>
    </div>
  );
}
