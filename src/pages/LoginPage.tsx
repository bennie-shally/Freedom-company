/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowLeft, LogIn, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CinematicBriefcaseScene, AnimationPhase } from '../components/CinematicBriefcaseScene';
import { cn } from '../lib/utils';

export const LoginPage: React.FC = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<AnimationPhase>('walking');
  const [skipIntro, setSkipIntro] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );

  // Discreet administrator portal verification mode (zero visible triggers or labels to regular visitors)
  const [elevatedMode, setElevatedMode] = useState(false);
  const tapTimestampsRef = useRef<number[]>([]);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/dashboard';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Discreet keyboard shortcut for authorized operators (Alt + Shift + A)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        setElevatedMode((prev) => !prev);
        setError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Discreet multi-tap on brand emblem (5 quick taps within 2.5s)
  const handleCrestInteraction = () => {
    const now = Date.now();
    const recent = tapTimestampsRef.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimestampsRef.current = recent;
    if (recent.length >= 5) {
      tapTimestampsRef.current = [];
      setElevatedMode((prev) => !prev);
      setError('');
    }
  };

  const verifyAdminSession = async (idToken: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/admin/verify-session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data?.isAdmin);
    } catch {
      return false;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const cred = await signInWithEmailAndPassword(auth, formData.email.trim(), formData.password);
      const idToken = await cred.user.getIdToken();
      const isVerifiedAdmin = await verifyAdminSession(idToken);

      if (elevatedMode) {
        if (isVerifiedAdmin) {
          navigate('/admin/dashboard', { replace: true });
          return;
        }
        await signOut(auth);
        setError('Access denied: Administrator privileges could not be verified.');
        return;
      }

      if (isVerifiedAdmin && !searchParams.get('redirect')) {
        navigate('/admin/dashboard', { replace: true });
        return;
      }

      navigate(redirectTo);
    } catch {
      setError('Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const isFormVisible =
    prefersReducedMotion ||
    webglFailed ||
    skipIntro ||
    phase === 'emerging' ||
    phase === 'ready';

  return (
    <div className="min-h-screen bg-[#060A13] relative overflow-x-clip flex flex-col">
      {/* 3D WebGL Stage */}
      {!webglFailed && (
        <CinematicBriefcaseScene
          reducedMotion={prefersReducedMotion}
          skipIntro={skipIntro}
          onPhaseChange={setPhase}
          onWebGLFallback={() => setWebglFailed(true)}
        />
      )}

      {/* Subtle Ambient Vignette & Reduced-Motion / Fallback Glow */}
      <div
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(37, 99, 235, 0.1) 0%, rgba(6, 10, 19, 0.35) 60%, rgba(4, 7, 15, 0.8) 100%)',
        }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-20 flex items-center justify-between px-4 sm:px-8 pt-5 pb-2">
        <button
          type="button"
          onClick={() => navigate('/landing')}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[rgba(14,21,37,0.86)] border border-white/10 text-slate-300 hover:text-white hover:border-white/25 transition-colors text-xs font-medium"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Home</span>
        </button>

        <span className="text-sm font-display font-bold tracking-tight text-white">
          Freedom Company
        </span>
      </header>

      {/* Main Content Wrapper */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-3.5 sm:px-6 py-5 sm:py-10">
        <AnimatePresence>
          {isFormVisible && (
            <motion.div
              key="login-portal"
              initial={
                prefersReducedMotion
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.44, y: 150 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.92, ease: [0.16, 1, 0.3, 1] }
              }
              className="w-full max-w-[430px] relative min-w-0"
            >
              {/* Luminous Upward Aura From Briefcase Portal */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 w-[88%] h-24 rounded-full opacity-75"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(96, 165, 250, 0.36) 0%, rgba(37, 99, 235, 0.12) 48%, transparent 75%)',
                }}
              />

              {/* Luxury Frosted-Obsidian Card (uses RGBA + specular border without backdrop-filter for 60fps WebGL) */}
              <div
                className={cn(
                  'relative rounded-3xl p-5 sm:p-8 border transition-colors duration-300',
                  elevatedMode
                    ? 'bg-[rgba(12,18,34,0.94)] border-amber-400/35 shadow-[0_28px_80px_-14px_rgba(230,190,114,0.28)]'
                    : 'bg-[rgba(10,16,30,0.9)] border-white/15 shadow-[0_28px_80px_-14px_rgba(37,99,235,0.42)]'
                )}
                style={{
                  boxShadow: elevatedMode
                    ? 'inset 0 1px 0 rgba(255,255,255,0.16), 0 28px 80px -14px rgba(230,190,114,0.25)'
                    : 'inset 0 1px 0 rgba(255,255,255,0.16), 0 28px 80px -14px rgba(37,99,235,0.38)',
                }}
              >
                {/* Internal bottom light sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-3xl"
                  style={{
                    background: elevatedMode
                      ? 'radial-gradient(ellipse at 50% 100%, rgba(230, 190, 114, 0.12) 0%, transparent 62%)'
                      : 'radial-gradient(ellipse at 50% 100%, rgba(59, 130, 246, 0.16) 0%, transparent 62%)',
                  }}
                />

                <div className="relative z-10 space-y-6">
                  {/* Crest Header (Discreet 5-tap entry point looks identical to normal brand mark) */}
                  <div className="flex flex-col items-center text-center gap-3">
                    <div
                      onClick={handleCrestInteraction}
                      className={cn(
                        'w-12 h-12 rounded-2xl flex items-center justify-center border select-none transition-colors',
                        elevatedMode
                          ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                          : 'bg-blue-600/20 border-blue-400/30 text-blue-300'
                      )}
                    >
                      <span className="font-display font-bold text-lg tracking-tight">F</span>
                    </div>

                    <div className="space-y-1">
                      <p
                        className={cn(
                          'text-xs font-semibold tracking-wide',
                          elevatedMode ? 'text-amber-300' : 'text-blue-400'
                        )}
                      >
                        {elevatedMode ? 'Executive Verification' : 'Member Vault Access'}
                      </p>
                      <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
                        {elevatedMode ? 'Operator Sign In' : 'Welcome Back'}
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-400">
                        {elevatedMode
                          ? 'Authenticate with an authorized administrator account.'
                          : 'Sign in to access your Freedom Company portfolio.'}
                      </p>
                    </div>
                  </div>

                  {/* Login Form */}
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="login-email" className="text-xs font-medium text-slate-300">
                        Email Address
                      </label>
                      <div className="flex items-center gap-3 bg-[#060A13]/90 border border-slate-700/80 px-4 py-3.5 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                        <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          required
                          className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium"
                          placeholder="name@example.com"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="login-password" className="text-xs font-medium text-slate-300">
                        Password
                      </label>
                      <div className="flex items-center gap-3 bg-[#060A13]/90 border border-slate-700/80 pl-4 pr-2 py-2 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                        <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium py-1.5"
                          placeholder="Enter your password"
                          value={formData.password}
                          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium text-center"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className={cn(
                        'w-full min-h-[48px] py-3.5 font-semibold text-sm rounded-xl shadow-lg active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2',
                        elevatedMode
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/25'
                          : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30'
                      )}
                    >
                      {loading ? (
                        'Verifying...'
                      ) : elevatedMode ? (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>Verify &amp; Enter Console</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-4 h-4" />
                          <span>Sign In</span>
                        </>
                      )}
                    </button>
                  </form>

                  <div className="pt-1 flex flex-col items-center gap-2">
                    {!elevatedMode ? (
                      <p className="text-center text-xs sm:text-sm text-slate-400">
                        New to Freedom Company?{' '}
                        <button
                          type="button"
                          onClick={() => navigate('/register')}
                          className="text-blue-400 hover:text-blue-300 font-semibold transition-colors"
                        >
                          Create an account
                        </button>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setElevatedMode(false);
                          setError('');
                        }}
                        className="text-xs text-slate-400 hover:text-white transition-colors"
                      >
                        Return to standard sign in
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Non-intrusive Skip Intro control during the brief opening sequence */}
      <AnimatePresence>
        {!isFormVisible && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-5 right-5 z-30"
          >
            <button
              type="button"
              onClick={() => setSkipIntro(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[rgba(14,21,37,0.88)] border border-white/15 text-xs font-medium text-slate-200 hover:text-white hover:border-white/30 transition-colors"
            >
              Skip intro
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
