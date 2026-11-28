/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldCheck,
  TrendingUp,
  CheckCircle2,
  ChevronRight,
  Banknote,
  Globe2,
  ArrowUpRight,
  Clock,
  Layers,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { formatCurrency, cn } from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';
import { COUNTRIES, COUNTRY_LIST, generateGlobalLiveTx, GlobalLiveTx } from '../lib/countries';
import { CountryCode } from '../types';
import heroSkylineImg from '../assets/images/hero_wealth_architecture_1795904705439.jpg';
import capitalVaultImg from '../assets/images/global_capital_vault_1795904706406.jpg';
import deskWorkspaceImg from '../assets/images/global_desk_workspace_1795904706944.jpg';

const TESTIMONIALS = [
  {
    name: 'Marcus Vance',
    role: 'Portfolio Investor · New York, USA',
    comment: 'Started with a $1,500 treasury cycle via Zelle. Withdrawals settle smoothly and the USD dashboard is crystal clear.',
  },
  {
    name: 'Maria Santos',
    role: 'Business Owner · Cebu, Philippines',
    comment: 'Malaking tulong ang Freedom Company. Direct GCash payouts and fast loan capital support helped me scale my savings.',
  },
  {
    name: 'Lukas Weber',
    role: 'Private Client · Berlin, Europe',
    comment: 'Having native EUR plans with SEPA Instant funding makes portfolio management effortless across borders.',
  },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Live Multi-Currency Transactions (USD, PHP, EUR)
  const [liveTransactions, setLiveTransactions] = useState<GlobalLiveTx[]>(() => [
    generateGlobalLiveTx('US'),
    generateGlobalLiveTx('PH'),
    generateGlobalLiveTx('EU'),
    generateGlobalLiveTx('US'),
    generateGlobalLiveTx('EU'),
  ]);
  const [regionFilter, setRegionFilter] = useState<'ALL' | 'US' | 'PH' | 'EU'>('ALL');

  // Interactive USD / Multi-Country Calculator (defaults to US Dollar)
  const [calcCountry, setCalcCountry] = useState<CountryCode>('US');
  const [calcAmount, setCalcAmount] = useState<number>(1000);
  const [calcTerm, setCalcTerm] = useState<'8H' | '24H' | '48H'>('24H');

  useEffect(() => {
    const interval = setInterval(() => {
      const forced = regionFilter === 'ALL' ? undefined : regionFilter;
      const newTx = generateGlobalLiveTx(forced);
      setLiveTransactions((prev) => [newTx, ...prev.slice(0, 5)]);
    }, 2800);

    return () => clearInterval(interval);
  }, [regionFilter]);

  const handleRegionFilter = (next: 'ALL' | 'US' | 'PH' | 'EU') => {
    setRegionFilter(next);
    const forced = next === 'ALL' ? undefined : next;
    setLiveTransactions([
      generateGlobalLiveTx(forced || 'US'),
      generateGlobalLiveTx(forced || 'PH'),
      generateGlobalLiveTx(forced || 'EU'),
      generateGlobalLiveTx(forced || 'US'),
      generateGlobalLiveTx(forced || 'PH'),
    ]);
  };

  const handleCalcCountrySwitch = (code: CountryCode) => {
    setCalcCountry(code);
    const info = COUNTRIES[code];
    setCalcAmount(info.defaultMinDeposit * 10);
  };

  const activeCalcInfo = COUNTRIES[calcCountry];
  const yieldRate = calcTerm === '8H' ? 0.15 : calcTerm === '24H' ? 0.45 : 0.85;
  const projectedProfit = Math.round((calcAmount || 0) * yieldRate);
  const projectedTotal = (calcAmount || 0) + projectedProfit;

  const presetValues =
    calcCountry === 'PH'
      ? [1000, 5000, 15000, 50000]
      : calcCountry === 'NG'
      ? [10000, 50000, 150000, 500000]
      : [100, 500, 2500, 10000];

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 overflow-x-clip relative">
      {/* Subtle Atmospheric Lighting */}
      <div className="blob-blue -top-24 right-0 opacity-60" />
      <div className="blob-emerald top-[35%] -left-24 opacity-40" />

      {/* Zone-Based Top Navigation Bar */}
      <header className="sticky top-0 z-50 bg-[#070B14]/85 backdrop-blur-xl border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-8">
          <Link to="/landing" className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-extrabold text-white text-base shadow-lg shadow-blue-600/25 shrink-0">
              F
            </div>
            <span className="font-display font-bold text-[15px] sm:text-lg tracking-tight text-white truncate">
              Freedom Company
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a href="#calculator" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Yield Calculator
            </a>
            <a href="#live-payouts" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Live Payouts
            </a>
            <a href="#capital-loans" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capital Loans
            </a>
            <a href="#global-coverage" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Global Currencies
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {!user && (
              <Link
                to="/login"
                className="hidden sm:inline-block text-sm font-medium text-slate-300 hover:text-white px-3 py-2 transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
            )}
            <Link
              to={user ? '/dashboard' : '/register'}
              className="px-3.5 sm:px-5 py-2 sm:py-2.5 min-h-[40px] flex items-center bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-lg shadow-blue-600/25 whitespace-nowrap shrink-0"
            >
              {user ? 'Dashboard' : 'Get Started'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-8 lg:pt-16 lg:pb-14">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-7 flex flex-col justify-between gap-6 sm:gap-8 min-w-0"
          >
            <div className="space-y-5 sm:space-y-6">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-blue-400">
                <span>Global Multi-Currency Platform</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">USD · PHP · EUR · GBP</span>
              </div>

              <h1
                className="font-display font-extrabold tracking-tight text-white leading-[1.1]"
                style={{ fontSize: 'clamp(1.85rem, 6.2vw, 3.75rem)', textWrap: 'balance' }}
              >
                Build Global Wealth in Your Local Currency
              </h1>

              <p className="text-slate-300 text-sm sm:text-lg leading-relaxed max-w-xl">
                Access automated investment plans starting from <span className="text-white font-semibold tabular-nums">$50.00</span> and instant capital loans up to <span className="text-white font-semibold tabular-nums">$50,000.00</span> — tailored for the United States, Philippines, Europe, and beyond.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-1 sm:pt-2">
                <Link
                  to={user ? '/dashboard' : '/register'}
                  className="px-6 py-3.5 min-h-[48px] bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm sm:text-base rounded-xl flex items-center justify-center gap-2.5 shadow-xl shadow-blue-600/25 transition-all active:scale-[0.98]"
                >
                  <span>{user ? 'Open Your Dashboard' : 'Create Free Account'}</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Link>
                <Link
                  to="/loan-info"
                  className="px-6 py-3.5 min-h-[48px] bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm sm:text-base rounded-xl flex items-center justify-center transition-all"
                >
                  Explore Capital Loans
                </Link>
              </div>
            </div>

            {/* Regional Currency Quick Bar */}
            <div className="pt-6 border-t border-slate-800/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="font-medium text-slate-300">Active Regional Interfaces:</span>
              <span>🇺🇸 USA (USD $)</span>
              <span>🇵🇭 Philippines (PHP ₱)</span>
              <span>🇪🇺 Europe (EUR €)</span>
              <span>🇬🇧 UK (GBP £)</span>
            </div>
          </motion.div>

          {/* Hero Visual Column */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 min-h-[340px] flex flex-col justify-end"
          >
            <img
              src={heroSkylineImg}
              alt="International financial district skyline at twilight"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/45 to-transparent" />

            <div className="relative z-10 p-6 space-y-4">
              <div className="bg-[#0E1525]/90 backdrop-blur-xl border border-slate-700/70 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">🇺🇸 USD Institutional Pool</span>
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    <ArrowUpRight className="w-3.5 h-3.5" /> +14.8% Avg. Cycle
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-mono font-bold text-white tabular-nums">$5,840.20</span>
                  <span className="text-xs text-slate-400 font-mono tabular-nums">Min Entry: $50.00</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 4-Column Proof Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-8 sm:mt-10">
          <StatCard label="Total Global Payouts" value="$14.8M+" detail="Verified USD Equivalent" />
          <StatCard label="Payout Success Rate" value="99.9%" detail="Automated Settlement" />
          <StatCard label="Active Investors" value="42,500+" detail="Across 8 Currencies" />
          <StatCard label="Max Capital Loan" value="$50,000" detail="Zero Collateral Entry" />
        </div>
      </section>

      {/* Interactive Yield & Multi-Currency Preview */}
      <section id="calculator" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-10 grid lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="lg:col-span-6 space-y-5 sm:space-y-6 min-w-0">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider">Interactive Yield Estimator</p>
              <h2 className="text-xl sm:text-3xl font-display font-bold text-white tracking-tight">
                Preview Your Returns by Country
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Select your region to preview local currency formatting, funding channels, and projected payout returns before creating your account.
              </p>
            </div>

            {/* Country Selector */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-400 block">Select Country Interface</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COUNTRY_LIST.slice(0, 4).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleCalcCountrySwitch(c.code)}
                    className={cn(
                      'px-3 py-2.5 min-h-[44px] rounded-xl border text-left text-xs font-semibold transition-all flex items-center gap-2 min-w-0',
                      calcCountry === c.code
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                    )}
                  >
                    <span className="shrink-0">{c.flag}</span>
                    <span className="truncate">{c.currency}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Amount & Presets */}
            <div className="space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-1.5 text-xs">
                <label className="font-medium text-slate-400">Investment Amount ({activeCalcInfo.currency})</label>
                <span className="text-slate-400">
                  Gateways: <span className="text-slate-200">{activeCalcInfo.payoutChannels.slice(0, 2).join(', ')}</span>
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono font-bold text-blue-400 text-lg">
                  {activeCalcInfo.symbol}
                </span>
                <input
                  type="number"
                  value={calcAmount || ''}
                  onChange={(e) => setCalcAmount(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 focus:border-blue-500 rounded-xl py-3.5 pl-12 pr-4 font-mono font-bold text-lg sm:text-xl text-white outline-none tabular-nums"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {presetValues.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCalcAmount(val)}
                    className="px-3 py-1.5 min-h-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-mono text-slate-300 tabular-nums transition-colors"
                  >
                    {formatCurrency(val, calcCountry)}
                  </button>
                ))}
              </div>
            </div>

            {/* Term Tabs */}
            <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 p-1 bg-slate-900 border border-slate-800 rounded-xl w-full sm:w-fit">
              {(['8H', '24H', '48H'] as const).map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setCalcTerm(term)}
                  className={cn(
                    'px-2 sm:px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-all text-center whitespace-nowrap',
                    calcTerm === term ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  )}
                >
                  {term} Cycle
                </button>
              ))}
            </div>
          </div>

          {/* Result Display */}
          <div className="lg:col-span-6 bg-[#070B14] border border-slate-800 rounded-2xl p-4 sm:p-8 space-y-5 sm:space-y-6 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xl shrink-0">{activeCalcInfo.flag}</span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{activeCalcInfo.name} Portfolio</p>
                  <p className="text-xs text-slate-400">Currency: {activeCalcInfo.currency}</p>
                </div>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-400 shrink-0">+{Math.round(yieldRate * 100)}% Est. Yield</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div className="min-w-0">
                <p className="text-xs text-slate-400 mb-1">Estimated Profit</p>
                <p className="text-xl sm:text-3xl font-mono font-bold text-emerald-400 tabular-nums break-words">
                  +{formatCurrency(projectedProfit, calcCountry)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400 mb-1">Total Maturity Value</p>
                <p className="text-xl sm:text-3xl font-mono font-bold text-white tabular-nums break-words">
                  {formatCurrency(projectedTotal, calcCountry)}
                </p>
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <button
                onClick={() => navigate(`/register?country=${calcCountry}`)}
                className="w-full py-3.5 min-h-[48px] bg-white hover:bg-slate-100 text-slate-950 font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.99] px-4"
              >
                <span className="truncate">Start in {activeCalcInfo.shortName} ({activeCalcInfo.currency})</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
              <p className="text-xs text-slate-500 text-center">
                Instant account setup · Regional deposit & withdrawal methods included
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Multi-Currency Payments (USD, PHP, EUR) */}
      <section id="live-payouts" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-10 space-y-6 sm:space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span>Live Multi-Country Settlement Feed</span>
              </div>
              <h2 className="text-xl sm:text-3xl font-display font-bold text-white tracking-tight">
                Live Global Payments in USD, PHP & EUR
              </h2>
            </div>

            {/* Region Filter Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto no-scrollbar">
              {[
                { key: 'ALL', label: 'All Regions' },
                { key: 'US', label: '🇺🇸 USD ($)' },
                { key: 'PH', label: '🇵🇭 PHP (₱)' },
                { key: 'EU', label: '🇪🇺 EUR (€)' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleRegionFilter(tab.key as any)}
                  className={cn(
                    'px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0',
                    regionFilter === tab.key
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <AnimatePresence mode="popLayout">
              {liveTransactions.map((tx) => (
                <motion.div
                  key={tx.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.25 }}
                  className="flex items-center justify-between p-4 rounded-xl bg-[#070B14]/80 border border-slate-800/80 hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={cn(
                        'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
                        tx.action === 'Deposit'
                          ? 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                          : tx.action === 'Investment'
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                      )}
                    >
                      {tx.action === 'Deposit' ? (
                        <TrendingUp className="w-5 h-5" />
                      ) : tx.action === 'Investment' ? (
                        <Layers className="w-5 h-5" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                        <span>{tx.countryFlag}</span>
                        <span>{tx.name}</span>
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {tx.action} · {tx.channel} · {tx.city}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-3">
                    <p
                      className={cn(
                        'font-mono font-bold text-sm sm:text-base tabular-nums',
                        tx.action === 'Withdrawal' ? 'text-emerald-400' : 'text-white'
                      )}
                    >
                      {formatCurrency(tx.amount, tx.countryCode)}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">{tx.currency}</p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Loan Highlight Section */}
      <section id="capital-loans" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-gradient-to-br from-[#0F2454] via-[#0E1B3D] to-[#0A1124] border border-blue-500/25 rounded-2xl overflow-hidden grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-5 sm:p-12 flex flex-col justify-between gap-6 sm:gap-8 min-w-0">
            <div className="space-y-3 sm:space-y-4">
              <span className="text-xs font-semibold text-blue-300 uppercase tracking-wider block">
                Freedom Capital Program
              </span>
              <h2 className="text-2xl sm:text-4xl font-display font-bold text-white tracking-tight leading-tight">
                Start Investing Without Initial Capital
              </h2>
              <p className="text-blue-100/80 text-sm sm:text-base leading-relaxed max-w-xl">
                Our internal Capital Loan system provides qualified members with instant funding from <span className="text-white font-semibold">$500.00 up to $50,000.00 USD</span> (or local currency equivalent) to launch their first investment plans and repay directly from earnings.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 py-4 sm:py-5 border-y border-white/10">
              <div className="min-w-0">
                <p className="text-xs text-blue-200/70">Max Allocation</p>
                <p className="text-base sm:text-lg font-mono font-bold text-white tabular-nums">$50,000.00</p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-blue-200/70">Approval Speed</p>
                <p className="text-base sm:text-lg font-bold text-white">Fast Review</p>
              </div>
              <div className="min-w-0 col-span-2 sm:col-span-1">
                <p className="text-xs text-blue-200/70">Settlement</p>
                <p className="text-base sm:text-lg font-bold text-emerald-400">Local Currency</p>
              </div>
            </div>

            <div>
              <Link
                to="/loan-info"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] bg-white hover:bg-blue-50 text-slate-950 rounded-xl font-semibold text-sm transition-all"
              >
                <Banknote className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Learn How Capital Loans Work</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] sm:min-h-[260px]">
            <img
              src={capitalVaultImg}
              alt="Private wealth advisory lounge"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-l from-transparent via-[#0E1B3D]/25 to-[#0E1B3D]" />
          </div>
        </div>
      </section>

      {/* Global Coverage & About Section */}
      <section id="global-coverage" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-800 relative min-h-[260px] sm:min-h-[300px]">
            <img
              src={deskWorkspaceImg}
              alt="Global wealth management workspace"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/80 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200 bg-[#070B14]/85 backdrop-blur-md p-3.5 rounded-xl border border-slate-700/60">
              <span className="flex items-center gap-2 font-medium">
                <Globe2 className="w-4 h-4 text-blue-400 shrink-0" />
                8 Country Currencies Supported
              </span>
              <span className="font-mono text-emerald-400 font-semibold">24/7 Active</span>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between gap-6 min-w-0">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider">Tailored Regional Experience</p>
              <h2 className="text-xl sm:text-3xl font-display font-bold text-white tracking-tight">
                One Platform, Localized for Every Country
              </h2>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                When you register, select your country to unlock localized investment plans, native currency accounting, and verified regional payment gateways.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {COUNTRY_LIST.map((c) => (
                <Link
                  key={c.code}
                  to={`/register?country=${c.code}`}
                  className="p-3.5 sm:p-4 rounded-xl bg-[#0E1525] border border-slate-800 hover:border-blue-500/40 transition-all flex items-center justify-between gap-2 group min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl shrink-0">{c.flag}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{c.name}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {c.currency} ({c.symbol}) · {c.payoutChannels[0]}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 transition-colors shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Member Testimonials */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider">Verified Member Feedback</p>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight">Trusted Across Continents</h2>
            </div>
            <p className="text-xs text-slate-400">Real regional settlement rails in USD, PHP, and EUR</p>
          </div>

          <div className="grid md:grid-cols-3 gap-4 sm:gap-5">
            {TESTIMONIALS.map((item) => (
              <div key={item.name} className="bg-[#0E1525] border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
                <p className="text-sm text-slate-300 leading-relaxed">“{item.comment}”</p>
                <div className="pt-4 border-t border-slate-800/80">
                  <p className="text-sm font-bold text-white">{item.name}</p>
                  <p className="text-xs text-slate-400">{item.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#05080F] py-8 sm:py-10 px-4 sm:px-6 mt-6 sm:mt-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <span className="font-display font-bold text-white text-sm">Freedom Company</span>
            <span aria-hidden="true">·</span>
            <span>Global Investment & Capital Network</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-white transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-white transition-colors">Register</Link>
            <span className="text-slate-500">
              © 2026 Freedom Company
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

const StatCard = ({ label, value, detail }: { label: string; value: string; detail: string }) => (
  <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-3.5 sm:p-5 flex flex-col gap-1 min-w-0">
    <span className="text-[11px] sm:text-xs text-slate-400 font-medium leading-snug">{label}</span>
    <span className="text-lg sm:text-3xl font-mono font-bold text-white tabular-nums tracking-tight break-words">{value}</span>
    <span className="text-[11px] sm:text-xs text-emerald-400 font-medium leading-snug">{detail}</span>
  </div>
);
