/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldAlert, ArrowLeft, Mail } from 'lucide-react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';

export const AdminLogin: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await userCredential.user.getIdToken();

      const verifyRes = await fetch('/api/admin/verify-session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      if (verifyRes.ok) {
        const data = await verifyRes.json();
        if (data?.isAdmin) {
          navigate('/admin/dashboard');
          return;
        }
      }

      await signOut(auth);
      setError('Unauthorized: Administrative access restricted to authorized accounts.');
    } catch (err: any) {
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Verification failed: Invalid credentials.');
      } else {
        setError('Access Denied: Unable to verify administrator session.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="blob-blue -top-24 -right-24 opacity-40" />

      <div className="w-full max-w-md bg-[#0E1525] border border-slate-800 rounded-2xl p-8 relative z-10 shadow-2xl space-y-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/15 flex items-center justify-center text-blue-400 border border-blue-500/25">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-display font-bold text-white tracking-tight">Admin Control Access</h1>
            <p className="text-xs text-slate-400">Authorized operators only</p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-400">Admin Email</label>
            <div className="flex items-center gap-3 bg-[#070B14] border border-slate-800 p-3.5 rounded-xl focus-within:border-blue-500 transition-colors">
              <Mail className="w-4 h-4 text-slate-400" />
              <input
                type="email"
                required
                className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium"
                placeholder="operator@freedom.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-400">Passcode</label>
            <div className="flex items-center gap-3 bg-[#070B14] border border-slate-800 p-3.5 rounded-xl focus-within:border-blue-500 transition-colors">
              <Lock className="w-4 h-4 text-slate-400" />
              <input
                type="password"
                required
                className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div className="text-rose-400 text-xs font-medium text-center bg-rose-500/10 py-3 px-4 rounded-xl border border-rose-500/25">
              {error}
            </div>
          )}

          <button
            disabled={loading}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl shadow-lg active:scale-[0.99] transition-all disabled:opacity-50"
          >
            {loading ? 'Verifying...' : 'Sign In to Admin'}
          </button>
        </form>

        <button
          onClick={() => navigate('/landing')}
          className="flex items-center justify-center gap-2 text-xs text-slate-400 hover:text-white transition-colors w-full"
        >
          <ArrowLeft className="w-4 h-4" /> Return to Landing Page
        </button>
      </div>
    </div>
  );
};
