/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, serverTimestamp, getDoc, collection, query, where, getDocs, writeBatch, increment, limit } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { User, Mail, Lock, UserPlus, ArrowLeft, Globe2, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateReferralCode, formatCurrency, cn } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import { COUNTRY_LIST, COUNTRIES, getCountryInfo } from '../lib/countries';
import { CountryCode } from '../types';
import { CinematicWelcomeScene, WelcomePhase } from '../components/CinematicWelcomeScene';

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialCountryParam = searchParams.get('country')?.toUpperCase();
  const initialCountry: CountryCode =
    initialCountryParam && initialCountryParam in COUNTRIES
      ? (initialCountryParam as CountryCode)
      : 'US';

  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(initialCountry);
  const [countryAccentSeed, setCountryAccentSeed] = useState(0);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    referralCode: searchParams.get('ref') || '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [phase, setPhase] = useState<WelcomePhase>('arrival');
  const [skipIntro, setSkipIntro] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );

  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const activeCountry = getCountryInfo(selectedCountry);

  const handleCountrySelect = (code: CountryCode) => {
    setSelectedCountry(code);
    setCountryAccentSeed((prev) => prev + 1);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, formData.email.trim(), formData.password);
      const user = userCredential.user;

      let referrerUid = null;
      let bonus = 0;

      if (formData.referralCode) {
        try {
          const referralCode = formData.referralCode.toUpperCase();
          const [settingsSnap, referrerQuerySnap] = await Promise.all([
            getDoc(doc(db, 'settings', 'global')),
            getDocs(query(collection(db, 'users'), where('referralCode', '==', referralCode), limit(1))),
          ]);

          if (settingsSnap.exists()) {
            bonus = settingsSnap.data().referralBonus || 0;
          }

          if (!referrerQuerySnap.empty) {
            referrerUid = referrerQuerySnap.docs[0].id;
          } else {
            const fallbackSnap = await getDocs(
              query(collection(db, 'users'), where('referralCode', '==', formData.referralCode.toLowerCase()), limit(1))
            );
            if (!fallbackSnap.empty) {
              referrerUid = fallbackSnap.docs[0].id;
            } else {
              throw new Error('Invalid referral code. Please check and try again.');
            }
          }
        } catch (err: any) {
          if (err.message.includes('Invalid referral code')) throw err;
          console.error('Referral check failed:', err);
        }
      }

      const batch = writeBatch(db);

      batch.set(doc(db, 'users', user.uid), {
        uid: user.uid,
        username: formData.username,
        email: formData.email.trim(),
        country: activeCountry.code,
        currency: activeCountry.currency,
        balance: 0,
        totalEarnings: 0,
        referralCode: generateReferralCode(),
        referredBy: formData.referralCode ? formData.referralCode.toUpperCase() : null,
        referredByUid: referrerUid,
        role: 'user',
        createdAt: serverTimestamp(),
      });

      if (referrerUid && bonus > 0) {
        batch.update(doc(db, 'users', referrerUid), {
          balance: increment(bonus),
          totalEarnings: increment(bonus),
        });
      }

      await batch.commit();
      navigate('/dashboard');
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered. Please use a different email or sign in.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password should be at least 6 characters.');
      } else if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else {
        try {
          handleFirestoreError(err, OperationType.WRITE, 'users');
        } catch {
          // logged
        }
        setError(err.message || 'An error occurred during registration.');
      }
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

  const showWelcomeTitle =
    !isFormVisible &&
    (phase === 'greeting' || phase === 'crest');

  return (
    <div className="min-h-screen bg-[#060A13] relative overflow-x-clip flex flex-col">
      {/* 3D Grand Atrium & Crest Welcome Stage */}
      {!webglFailed && (
        <CinematicWelcomeScene
          reducedMotion={prefersReducedMotion}
          skipIntro={skipIntro}
          countryAccentSeed={countryAccentSeed}
          onPhaseChange={setPhase}
          onWebGLFallback={() => setWebglFailed(true)}
        />
      )}

      {/* Subtle Warm Gold & Sapphire Ambient Vignette */}
      <div
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(230, 190, 114, 0.08) 0%, rgba(16, 185, 129, 0.04) 36%, rgba(6, 10, 19, 0.42) 66%, rgba(4, 7, 15, 0.86) 100%)',
        }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-20 flex items-center justify-between px-4 sm:px-8 pt-5 pb-2">
        <button
          type="button"
          onClick={() => navigate('/landing')}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[rgba(14,21,37,0.88)] border border-white/10 text-slate-300 hover:text-white hover:border-white/25 transition-colors text-xs font-medium"
          aria-label="Back to landing"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Home</span>
        </button>

        <span className="text-sm font-display font-bold tracking-tight text-white">
          Freedom Company
        </span>
      </header>

      {/* Editorial Welcome Sequence Banner (synced with Ambassador gesture & Crest rise) */}
      <AnimatePresence>
        {showWelcomeTitle && (
          <motion.div
            key="welcome-atrium-title"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed inset-x-0 top-20 sm:top-24 z-10 flex flex-col items-center text-center px-4 sm:px-6"
          >
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-amber-300/90 mb-2">
              Global Member Onboarding
            </p>
            <h2 className="text-xl sm:text-4xl md:text-5xl font-display font-bold text-white tracking-tight leading-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.7)]">
              Welcome to{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-300 to-emerald-300">
                Freedom Company
              </span>
            </h2>
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="mt-3 h-px w-40 sm:w-64 origin-center bg-gradient-to-r from-transparent via-amber-300/80 to-transparent"
            />
            <p className="mt-2.5 text-[11px] sm:text-xs font-mono tracking-[0.14em] text-slate-300/85">
              USD · PHP · EUR · GBP · CAD · AUD · NGN · AED
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Registration Portal Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-3.5 sm:px-6 py-5 sm:py-10">
        <AnimatePresence>
          {isFormVisible && (
            <motion.div
              key="register-portal"
              initial={
                prefersReducedMotion
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.9, y: 48 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.85, ease: [0.16, 1, 0.3, 1] }
              }
              className="w-full max-w-2xl relative min-w-0"
            >
              {/* Soft Champagne & Emerald Aura */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 w-[84%] h-24 rounded-full opacity-75"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(230, 190, 114, 0.24) 0%, rgba(16, 185, 129, 0.1) 48%, transparent 76%)',
                }}
              />

              {/* Single-elevation Frosted-Obsidian Card (zero backdrop-filter for crisp 60fps WebGL) */}
              <div
                className="relative rounded-3xl p-5 sm:p-8 bg-[rgba(10,16,30,0.9)] border border-white/15"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.14), 0 28px 80px -14px rgba(15,23,42,0.75)',
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-3xl"
                  style={{
                    background:
                      'radial-gradient(ellipse at 50% 0%, rgba(230, 190, 114, 0.1) 0%, transparent 56%)',
                  }}
                />

                <div className="relative z-10 space-y-6">
                  {/* Welcome Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-white/10 pb-5">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
                      <span className="font-display font-bold text-lg tracking-tight">F</span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
                        Welcome to Freedom Company
                      </p>
                      <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
                        Choose Your Country &amp; Start Investing
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-400">
                        Your dashboard, investment plans, deposits, and withdrawals will automatically operate in your selected country&apos;s currency.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleRegister} className="space-y-6">
                    {/* Interactive Country & Currency Toggle */}
                    <div className="bg-[#070C18]/90 border border-slate-800/90 rounded-2xl p-3.5 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                          <Globe2 className="w-4 h-4 text-blue-400 shrink-0" />
                          <span>Select Country &amp; Currency</span>
                        </label>
                        <span className="text-xs font-mono font-semibold text-amber-300">
                          Active: {activeCountry.currency} ({activeCountry.symbol})
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                        {COUNTRY_LIST.map((country) => {
                          const isSelected = selectedCountry === country.code;
                          return (
                            <button
                              key={country.code}
                              type="button"
                              onClick={() => handleCountrySelect(country.code)}
                              className={cn(
                                'min-h-[44px] p-2.5 sm:p-3 rounded-xl border text-left transition-all flex flex-col gap-1 relative min-w-0',
                                isSelected
                                  ? 'bg-blue-600/20 border-blue-500 text-white shadow-lg shadow-blue-600/15'
                                  : 'bg-[#060A13]/85 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                              )}
                            >
                              <div className="flex items-center justify-between w-full">
                                <span className="text-xl leading-none">{country.flag}</span>
                                {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />}
                              </div>
                              <span className="text-xs font-bold truncate mt-1 w-full">{country.shortName}</span>
                              <span className="text-[11px] font-mono text-slate-400 truncate w-full">
                                {country.currency} · {country.symbol}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Live Regional Interface Preview */}
                      <div className="bg-[#060A13] border border-slate-800/90 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-2xl shrink-0">{activeCountry.flag}</span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {activeCountry.name} Interface Active
                            </p>
                            <p className="text-xs text-slate-400 break-words">
                              Local Gateways: {activeCountry.payoutChannels.slice(0, 3).join(' · ')}
                            </p>
                          </div>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-[11px] text-slate-400">Min Deposit / Max Loan</p>
                          <p className="text-xs font-mono font-semibold text-emerald-400 tabular-nums break-words">
                            {formatCurrency(activeCountry.defaultMinDeposit, activeCountry.code)} ·{' '}
                            {formatCurrency(activeCountry.defaultMaxLoan, activeCountry.code)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Account Credentials */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <InputGroup htmlFor="register-username" label="Full Name" icon={<User className="w-4 h-4" />}>
                        <input
                          id="register-username"
                          type="text"
                          autoComplete="name"
                          required
                          className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium"
                          placeholder={`Ex. ${activeCountry.sampleName}`}
                          value={formData.username}
                          onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        />
                      </InputGroup>

                      <InputGroup htmlFor="register-email" label="Email Address" icon={<Mail className="w-4 h-4" />}>
                        <input
                          id="register-email"
                          type="email"
                          autoComplete="email"
                          required
                          className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium"
                          placeholder={`Ex. ${activeCountry.sampleEmail}`}
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        />
                      </InputGroup>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="register-password" className="text-xs font-medium text-slate-300">
                          Password
                        </label>
                        <div className="flex items-center gap-3 bg-[#060A13]/95 border border-slate-700/80 pl-4 pr-2 py-2 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                          <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                          <input
                            id="register-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 text-sm font-medium py-1.5"
                            placeholder="Minimum 6 characters"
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

                      <InputGroup
                        htmlFor="register-referral"
                        label="Referral Code (Optional)"
                        icon={<UserPlus className="w-4 h-4" />}
                      >
                        <input
                          id="register-referral"
                          type="text"
                          className="bg-transparent border-none outline-none w-full text-blue-400 placeholder:text-slate-500 text-sm font-mono font-semibold uppercase tracking-wider"
                          placeholder="Ex. ABCD12"
                          value={formData.referralCode}
                          onChange={(e) => setFormData({ ...formData, referralCode: e.target.value.toUpperCase() })}
                        />
                      </InputGroup>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium text-center"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[48px] py-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl shadow-xl shadow-blue-600/25 active:scale-[0.99] transition-all disabled:opacity-50"
                    >
                      {loading
                        ? 'Creating Your Account...'
                        : `Create ${activeCountry.shortName} (${activeCountry.currency}) Account`}
                    </button>

                    <p className="text-center text-sm text-slate-400">
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="text-blue-400 hover:text-blue-300 font-semibold transition-colors"
                      >
                        Sign in here
                      </button>
                    </p>
                  </form>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Non-intrusive Skip Intro control during the opening atrium welcome */}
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

const InputGroup = ({
  htmlFor,
  label,
  icon,
  children,
}: {
  htmlFor: string;
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={htmlFor} className="text-xs font-medium text-slate-300">
      {label}
    </label>
    <div className="flex items-center gap-3 bg-[#060A13]/95 border border-slate-700/80 px-4 py-3.5 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
      <div className="text-slate-400 shrink-0">{icon}</div>
      {children}
    </div>
  </div>
);
