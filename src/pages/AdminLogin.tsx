/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldAlert, ArrowLeft, Mail, Eye, EyeOff, KeyRound, CheckCircle2 } from 'lucide-react';
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';

export const AdminLogin: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);

  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const navigate = useNavigate();

  // If already signed in with an authorized admin session, smoothly enter dashboard
  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    setCheckingSession(true);

    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/admin/verify-session', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (data?.isAdmin) {
            navigate('/admin/dashboard', { replace: true });
            return;
          }
        }
      } catch {
        // Stay on login form if session check fails
      } finally {
        if (!cancelled) setCheckingSession(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, authLoading, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const cleanEmail = email.trim();
      const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const idToken = await userCredential.user.getIdToken(true);

      const verifyRes = await fetch('/api/admin/verify-session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      const data = await verifyRes.json().catch(() => null);
      if (verifyRes.ok && data?.isAdmin) {
        navigate('/admin/dashboard', { replace: true });
        return;
      }

      await signOut(auth);
      if (verifyRes.status === 401) {
        setError('Session verification failed. Please refresh the page and sign in again.');
      } else if (verifyRes.status === 403) {
        setError('Unauthorized: This account does not have administrator privileges.');
      } else {
        setError('Unable to verify administrator session with server. Please try again.');
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found'
      ) {
        setError('Invalid admin email or password. Please check and try again.');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (code === 'auth/user-disabled') {
        setError('This administrator account is currently disabled in Firebase Auth.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please wait a moment and try again.');
      } else if (code === 'auth/network-request-failed') {
        setError('Network error connecting to authentication service. Check your connection.');
      } else {
        setError(err?.message || 'Unable to sign in right now. Please check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      setError('Please enter your administrator email address.');
      return;
    }
    setResetLoading(true);
    setError('');
    setResetSent(false);
    try {
      await sendPasswordResetEmail(auth, resetEmail.trim());
      setResetSent(true);
    } catch (err: any) {
      if (err?.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (err?.code === 'auth/user-not-found') {
        setResetSent(true);
      } else {
        setError('Unable to send reset link right now.');
      }
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#3154E8] flex flex-col items-center justify-center p-4 pb-20 sm:p-6 relative overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 22%, rgba(79, 125, 255, 0.45) 0%, rgba(49, 84, 232, 0.98) 60%, rgba(33, 62, 194, 1) 100%)',
        }}
      />

      <div className="w-full max-w-md bg-[#0f172a] border border-white/15 rounded-3xl p-6 sm:p-8 relative z-10 shadow-2xl space-y-6">
        <div className="flex flex-col items-center gap-3.5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/15 flex items-center justify-center text-blue-400 border border-blue-400/30">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-400">
              Freedom Company Console
            </p>
            <h1 className="text-2xl font-display font-bold text-white tracking-tight">
              {resetMode ? 'Reset Admin Password' : 'Admin Control Access'}
            </h1>
            <p className="text-xs text-slate-400">
              {resetMode
                ? 'Receive a password reset link at your admin email'
                : 'Sign in with your administrator email and password'}
            </p>
          </div>
        </div>

        {checkingSession ? (
          <div className="py-6 text-center text-xs font-medium text-blue-300">
            Checking active administrator session...
          </div>
        ) : resetMode ? (
          <form onSubmit={handleReset} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-reset-email" className="text-xs font-medium text-slate-300">
                Admin Email
              </label>
              <div className="flex items-center gap-3 bg-[#070B14] border border-slate-700/80 px-4 py-3 rounded-xl focus-within:border-blue-500 transition-colors">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  id="admin-reset-email"
                  type="email"
                  required
                  className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium"
                  placeholder="admin@freedomcompany.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <div role="alert" className="text-rose-300 text-xs font-medium text-center bg-rose-500/15 py-3 px-4 rounded-xl border border-rose-500/30">
                {error}
              </div>
            )}

            {resetSent && (
              <div role="status" className="text-emerald-200 text-xs font-medium text-center bg-emerald-500/15 py-3 px-4 rounded-xl border border-emerald-400/30 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                <span>If an account matches that email, a reset link has been sent.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={resetLoading}
              className="w-full min-h-[48px] py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl shadow-lg active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>{resetLoading ? 'Sending...' : 'Send Reset Link'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setResetMode(false);
                setResetSent(false);
                setError('');
              }}
              className="min-h-[44px] text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
            >
              Back to Admin Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-email" className="text-xs font-medium text-slate-300">
                Admin Email
              </label>
              <div className="flex items-center gap-3 bg-[#020617] border border-slate-700/80 px-4 py-3 rounded-xl focus-within:border-blue-500 transition-colors">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium"
                  placeholder="admin@freedomcompany.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="admin-password" className="text-xs font-medium text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetMode(true);
                    setResetSent(false);
                    setError('');
                  }}
                  className="text-xs text-blue-400 hover:text-blue-300 font-medium transition-colors"
                >
                  Forgot password?
                </button>
              </div>
              <div className="flex items-center gap-3 bg-[#020617] border border-slate-700/80 pl-4 pr-2 py-1.5 rounded-xl focus-within:border-blue-500 transition-colors">
                <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium py-1.5"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="text-rose-300 text-xs font-medium text-center bg-rose-500/15 py-3 px-4 rounded-xl border border-rose-500/30">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl shadow-lg active:scale-[0.99] transition-all disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Sign In to Admin'}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={() => navigate('/landing')}
          className="flex items-center justify-center gap-2 min-h-[44px] text-xs text-slate-400 hover:text-white transition-colors w-full"
        >
          <ArrowLeft className="w-4 h-4" /> Return to Landing Page
        </button>
      </div>
    </div>
  );
};
