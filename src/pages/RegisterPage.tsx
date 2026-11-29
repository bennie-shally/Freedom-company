/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, serverTimestamp, getDoc, collection, query, where, getDocs, writeBatch, increment, limit } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { User, Mail, Lock, UserPlus, ArrowLeft, Globe2, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { motion } from 'motion/react';
import { generateReferralCode, formatCurrency, cn } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import { COUNTRY_LIST, COUNTRIES, getCountryInfo } from '../lib/countries';
import { CountryCode } from '../types';

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialCountryParam = searchParams.get('country')?.toUpperCase();
  const initialCountry: CountryCode =
    initialCountryParam && initialCountryParam in COUNTRIES
      ? (initialCountryParam as CountryCode)
      : 'US';

  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(initialCountry);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    referralCode: searchParams.get('ref') || '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const activeCountry = getCountryInfo(selectedCountry);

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

  return (
    <div className="min-h-dvh bg-[#3154E8] relative overflow-x-clip flex flex-col">
      {/* Matching Clean Freedom Cobalt-Blue Backdrop (No 3D briefcase animation — exclusive to Login) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 50% 22%, rgba(79, 125, 255, 0.45) 0%, rgba(49, 84, 232, 0.98) 60%, rgba(33, 62, 194, 1) 100%)',
        }}
      />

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

        <div className="flex items-center gap-3">
          <span className="text-sm font-display font-bold tracking-tight text-white">
            Freedom Company
          </span>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="hidden sm:inline-flex items-center px-3.5 py-2 min-h-[44px] rounded-xl bg-[#0B1221]/85 border border-white/20 text-blue-300 hover:text-white hover:border-white/40 transition-colors text-xs font-semibold shadow-md"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Main Registration Container (Fast 60fps GPU-composited Welcome Animation, zero WebGL lag) */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-3.5 sm:px-6 pt-3 pb-20 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-2xl relative min-w-0"
        >
          {/* Fast Welcome-to-Freedom-Company Banner Animation */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3.5 flex items-center justify-center gap-3 px-4 py-2.5 rounded-2xl bg-[#0f172a]/90 border border-white/15 shadow-lg"
          >
            <svg
              viewBox="0 0 36 36"
              className="w-7 h-7 shrink-0 text-blue-400"
              fill="none"
              aria-hidden="true"
            >
              <motion.circle
                cx="18"
                cy="18"
                r="15"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              />
              <motion.path
                d="M12.5 18.5L16.2 22.2L23.8 14.2"
                stroke="#60A5FA"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.42, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
            <div className="min-w-0 text-left">
              <motion.p
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, delay: 0.12 }}
                className="text-xs sm:text-sm font-display font-bold text-white tracking-tight truncate"
              >
                Welcome to Freedom Company
              </motion.p>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.2 }}
                className="text-[11px] text-blue-200/80 truncate"
              >
                Instant global account setup · {activeCountry.currency} ready
              </motion.p>
            </div>
          </motion.div>

          <div
            className="relative rounded-3xl p-5 sm:p-8 bg-[#0f172a] border border-white/15"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 28px 64px -14px rgba(10, 22, 74, 0.65)',
            }}
          >
            <div className="relative z-10 space-y-6">
              {/* Brand Crest & Welcome Header */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-white/10 pb-5">
                <motion.div
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.36, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="w-12 h-12 rounded-2xl bg-blue-600/25 border border-blue-400/40 text-blue-300 flex items-center justify-center shrink-0"
                >
                  <span className="font-display font-bold text-lg tracking-tight">F</span>
                </motion.div>
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-semibold text-blue-400 uppercase tracking-[0.18em]">
                    Freedom Company Membership
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
                    Create Your Global Account
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Choose your country to activate local currency pricing, deposits, and withdrawals automatically.
                  </p>
                </div>
              </div>

              <form onSubmit={handleRegister} className="space-y-6">
                {/* Interactive Country & Currency Selector */}
                <div className="bg-[#020617] border border-slate-800 rounded-2xl p-3.5 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                      <Globe2 className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>Select Country &amp; Currency</span>
                    </label>
                    <span className="text-xs font-mono font-semibold text-blue-300">
                      Active: {activeCountry.currency} ({activeCountry.symbol})
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                    {COUNTRY_LIST.map((country) => {
                      const isSelected = selectedCountry === country.code;
                      return (
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          key={country.code}
                          type="button"
                          onClick={() => setSelectedCountry(country.code)}
                          className={cn(
                            'min-h-[44px] p-2.5 sm:p-3 rounded-xl border text-left transition-all flex flex-col gap-1 relative min-w-0',
                            isSelected
                              ? 'bg-blue-600/20 border-blue-500 text-white shadow-lg shadow-blue-600/15'
                              : 'bg-[#0B1221] border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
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
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Live Regional Interface Preview */}
                  <motion.div
                    key={activeCountry.code}
                    initial={{ opacity: 0.6, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className="bg-[#0B1221] border border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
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
                  </motion.div>
                </div>

                {/* Account Details Grid */}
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
                    <label htmlFor="register-password" className="text-xs font-medium text-slate-200">
                      Password
                    </label>
                    <div className="flex items-center gap-3 bg-[#020617] border border-slate-700/80 pl-4 pr-2 py-1.5 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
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
                    className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-medium text-center"
                  >
                    {error}
                  </div>
                )}

                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] py-3.5 bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm rounded-xl shadow-xl shadow-blue-600/25 transition-all disabled:opacity-50"
                >
                  {loading
                    ? 'Creating Your Account...'
                    : `Create ${activeCountry.shortName} (${activeCountry.currency}) Account`}
                </motion.button>

                <p className="text-center text-xs sm:text-sm text-slate-400">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="text-blue-400 hover:text-blue-300 font-semibold transition-colors py-1"
                  >
                    Sign in here
                  </button>
                </p>
              </form>
            </div>
          </div>
        </motion.div>
      </main>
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
    <label htmlFor={htmlFor} className="text-xs font-medium text-slate-200">
      {label}
    </label>
    <div className="flex items-center gap-3 bg-[#020617] border border-slate-700/80 px-4 py-3 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
      <div className="text-slate-400 shrink-0">{icon}</div>
      {children}
    </div>
  </div>
);
