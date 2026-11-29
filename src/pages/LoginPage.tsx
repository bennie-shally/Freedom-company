/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  ArrowLeft,
  LogIn,
  Eye,
  EyeOff,
  ShieldCheck,
  RotateCcw,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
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

  // Forgot password inline view
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  // 3D Sequence state
  const [phase, setPhase] = useState<AnimationPhase>('walking');
  const [skipIntro, setSkipIntro] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );

  // Discreet administrator portal verification mode (zero visible triggers or hints to regular visitors)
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
        setResetMode(false);
        setError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Discreet multi-tap on brand crest (5 quick taps within 2.5s)
  const handleCrestInteraction = () => {
    const now = Date.now();
    const recent = tapTimestampsRef.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimestampsRef.current = recent;
    if (recent.length >= 5) {
      tapTimestampsRef.current = [];
      setElevatedMode((prev) => !prev);
      setResetMode(false);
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
      const idToken = await cred.user.getIdToken(true);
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

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      setError('Please enter your account email address.');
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
        setError('Unable to send reset link right now. Please try again shortly.');
      }
    } finally {
      setResetLoading(false);
    }
  };

  const handleReplay = () => {
    setSkipIntro(false);
    setPhase('walking');
    setReplayKey((prev) => prev + 1);
  };

  const isFormVisible =
    prefersReducedMotion ||
    webglFailed ||
    skipIntro ||
    phase === 'emerging' ||
    phase === 'ready';

  return (
    <div className="min-h-dvh bg-[#3154E8] relative overflow-x-clip flex flex-col">
      {/* Clean Solid Freedom Cobalt-Blue Backdrop (seamless underneath WebGL & fallback) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[#3154E8]"
      />

      {/* Minimalist 3D GLB Stage (Exclusive to Login Page) */}
      {!webglFailed && !prefersReducedMotion && (
        <CinematicBriefcaseScene
          reducedMotion={prefersReducedMotion}
          skipIntro={skipIntro}
          replayKey={replayKey}
          onPhaseChange={setPhase}
          onWebGLFallback={() => setWebglFailed(true)}
        />
      )}

      {/* Minimal Header */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-8 pt-4 sm:pt-5 pb-2">
        <button
          type="button"
          onClick={() => navigate('/landing')}
          className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl bg-[#0B1221]/85 border border-white/20 text-slate-100 hover:text-white hover:border-white/40 transition-colors text-xs font-medium shadow-md"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Home</span>
        </button>

        <div className="flex items-center gap-2.5">
          {!webglFailed && !prefersReducedMotion && isFormVisible && (
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-[#0B1221]/80 border border-white/15 text-slate-200 hover:text-white hover:border-white/35 transition-colors text-xs font-medium shadow-md"
              aria-label="Replay animation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          )}
          <span className="text-sm font-display font-bold tracking-tight text-white drop-shadow-sm">
            Freedom Company
          </span>
        </div>
      </header>

      {/* Main Content Stage: Right-aligned on Desktop, Lower-half on Mobile so character + briefcase stay clearly visible in upper blue stage */}
      <main className="relative z-10 flex-1 flex flex-col justify-end lg:flex-row lg:items-center lg:justify-end px-3.5 sm:px-6 lg:pr-12 xl:pr-20 pt-[44dvh] lg:pt-6 pb-3 sm:pb-8 lg:py-8">
        <AnimatePresence>
          {isFormVisible && (
            <motion.div
              key="login-portal"
              initial={
                prefersReducedMotion
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.45, y: 80, x: -30 }
              }
              animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.85, ease: [0.16, 1, 0.3, 1] }
              }
              className="w-full max-w-[400px] mx-auto lg:mx-0 relative min-w-0"
            >
              {/* Soft Golden-White Emergence Glow from Briefcase */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 w-[86%] h-20 rounded-full opacity-80"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(255, 224, 138, 0.45) 0%, rgba(251, 191, 36, 0.14) 50%, transparent 76%)',
                }}
              />

              {/* Clean Obsidian-Navy Card matching Freedom Company & Reference Contrast */}
              <div
                className={cn(
                  'relative rounded-3xl p-4 sm:p-7 border transition-colors duration-300',
                  elevatedMode
                    ? 'bg-[#0B1221]/95 border-amber-400/50'
                    : 'bg-[#0B1221]/95 border-white/20'
                )}
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 28px 64px -14px rgba(10, 22, 74, 0.65)',
                }}
              >
                <div className="relative z-10 space-y-3.5 sm:space-y-5">
                  {/* Crest & Heading */}
                  <div className="flex flex-col items-center text-center gap-1.5 sm:gap-2.5">
                    <div
                      onClick={handleCrestInteraction}
                      className={cn(
                        'w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center border select-none transition-colors',
                        elevatedMode
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                          : 'bg-blue-600/25 border-blue-400/40 text-blue-300'
                      )}
                    >
                      <span className="font-display font-bold text-base sm:text-lg tracking-tight">F</span>
                    </div>

                    <div className="space-y-1">
                      <p
                        className={cn(
                          'text-[11px] font-semibold uppercase tracking-[0.18em]',
                          elevatedMode ? 'text-amber-300' : 'text-blue-400'
                        )}
                      >
                        {resetMode
                          ? 'Account Recovery'
                          : elevatedMode
                          ? 'Executive Verification'
                          : 'Freedom Company'}
                      </p>
                      <h1 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight">
                        {resetMode
                          ? 'Reset Password'
                          : elevatedMode
                          ? 'Operator Sign In'
                          : 'Welcome Back'}
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-400">
                        {resetMode
                          ? 'Enter your email to receive a password reset link.'
                          : elevatedMode
                          ? 'Authenticate with an authorized administrator account.'
                          : 'Sign in to access your Freedom Company account.'}
                      </p>
                    </div>
                  </div>

                  {resetMode ? (
                    <form onSubmit={handlePasswordReset} className="space-y-4">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="reset-email" className="text-xs font-medium text-slate-200">
                          Account Email Address
                        </label>
                        <div className="flex items-center gap-3 bg-[#070B14] border border-slate-700/80 px-4 py-3 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                          <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                          <input
                            id="reset-email"
                            type="email"
                            autoComplete="email"
                            required
                            className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium"
                            placeholder="name@example.com"
                            value={resetEmail}
                            onChange={(e) => setResetEmail(e.target.value)}
                          />
                        </div>
                      </div>

                      {error && (
                        <div
                          role="alert"
                          className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-medium text-center"
                        >
                          {error}
                        </div>
                      )}

                      {resetSent && (
                        <div
                          role="status"
                          className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-xs font-medium flex items-center justify-center gap-2 text-center"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                          <span>
                            If an account matches that email, a reset link has been sent.
                          </span>
                        </div>
                      )}

                      <motion.button
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.985 }}
                        type="submit"
                        disabled={resetLoading}
                        className="w-full min-h-[48px] py-3 bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm rounded-xl shadow-lg shadow-blue-600/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>{resetLoading ? 'Sending Link...' : 'Send Reset Link'}</span>
                      </motion.button>

                      <div className="text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setResetMode(false);
                            setResetSent(false);
                            setError('');
                          }}
                          className="min-h-[44px] px-3 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
                        >
                          Back to sign in
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <form onSubmit={handleLogin} className="space-y-3 sm:space-y-3.5">
                        <div className="flex flex-col gap-1">
                          <label htmlFor="login-email" className="text-xs font-medium text-slate-200">
                            Email Address
                          </label>
                          <div className="flex items-center gap-3 bg-[#070B14] border border-slate-700/80 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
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

                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <label htmlFor="login-password" className="text-xs font-medium text-slate-200">
                              Password
                            </label>
                            {!elevatedMode && (
                              <button
                                type="button"
                                onClick={() => {
                                  setResetEmail(formData.email);
                                  setResetMode(true);
                                  setResetSent(false);
                                  setError('');
                                }}
                                className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors py-0.5"
                              >
                                Forgot password?
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-3 bg-[#070B14] border border-slate-700/80 pl-3.5 sm:pl-4 pr-2 py-1 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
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
                            className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-medium text-center"
                          >
                            {error}
                          </div>
                        )}

                        <motion.button
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.985 }}
                          type="submit"
                          disabled={loading}
                          className={cn(
                            'w-full min-h-[48px] py-3 font-semibold text-sm rounded-xl shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2',
                            elevatedMode
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/25'
                              : 'bg-[#2563EB] hover:bg-[#3B82F6] text-white shadow-blue-600/30'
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
                        </motion.button>
                      </form>

                      <div className="pt-0.5 flex flex-col items-center gap-1.5">
                        {!elevatedMode ? (
                          <p className="text-center text-xs sm:text-sm text-slate-400">
                            New to Freedom Company?{' '}
                            <button
                              type="button"
                              onClick={() => navigate('/register')}
                              className="text-blue-400 hover:text-blue-300 font-semibold transition-colors py-1"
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
                            className="min-h-[44px] px-3 text-xs text-slate-300 hover:text-white transition-colors"
                          >
                            Return to standard sign in
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Non-intrusive Skip Intro control during the opening sequence */}
      <AnimatePresence>
        {!isFormVisible && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-5 sm:bottom-6 right-4 sm:right-6 z-30"
          >
            <button
              type="button"
              onClick={() => setSkipIntro(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B1221]/90 border border-white/25 text-xs font-medium text-white hover:border-white/50 transition-colors shadow-lg"
            >
              Skip intro
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
