/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, increment, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import {
  Wallet,
  TrendingUp,
  Users,
  Clock,
  Zap,
  Banknote,
  ShieldCheck,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  MessageSquare,
  UserCircle,
  CheckCircle2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Investment } from '../types';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import { TradingChart } from '../components/TradingChart';
import { COUNTRIES, generateGlobalLiveTx, GlobalLiveTx } from '../lib/countries';

export const Dashboard: React.FC = () => {
  const { user, userData, loading: authLoading, userCountry, countryInfo } = useAuth();
  const [activeInvestments, setActiveInvestments] = useState<Investment[]>([]);
  const [activePayouts, setActivePayouts] = useState<GlobalLiveTx[]>(() => {
    const region = userCountry === 'US' || userCountry === 'PH' || userCountry === 'EU' ? userCountry : undefined;
    return [
      generateGlobalLiveTx(region),
      generateGlobalLiveTx('US'),
      generateGlobalLiveTx('PH'),
      generateGlobalLiveTx('EU'),
    ];
  });
  const [activeUsersCount, setActiveUsersCount] = useState(Math.floor(Math.random() * (680 - 220 + 1) + 220));
  const navigate = useNavigate();

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveUsersCount((prev) => {
        const change = Math.floor(Math.random() * 25) - 12;
        const next = prev + change;
        return Math.max(150, Math.min(980, next));
      });
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const region = userCountry === 'US' || userCountry === 'PH' || userCountry === 'EU' ? userCountry : undefined;
      setActivePayouts((prev) => [generateGlobalLiveTx(region), ...prev.slice(0, 3)]);
    }, 3500);
    return () => clearInterval(interval);
  }, [userCountry]);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'investments'),
      where('userId', '==', user.uid),
      where('status', '==', 'running')
    );

    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        const investments = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Investment));
        setActiveInvestments(investments);

        const now = new Date().getTime();
        const expiredInvestments = investments.filter((inv) => {
          const endTime = inv.endsAt?.toDate?.() || new Date(inv.endsAt);
          return endTime.getTime() <= now && inv.status === 'running';
        });

        if (expiredInvestments.length > 0 && user) {
          const batch = writeBatch(db);
          let totalProfit = 0;

          expiredInvestments.forEach((inv) => {
            batch.update(doc(db, 'investments', inv.id), {
              status: 'completed',
              completedAt: new Date(),
            });
            totalProfit += inv.profit;
          });

          batch.update(doc(db, 'users', user.uid), {
            balance: increment(totalProfit),
            totalEarnings: increment(totalProfit),
          });

          try {
            await batch.commit();
          } catch (err) {
            console.error('Failed to auto-credit profit:', err);
            handleFirestoreError(err, OperationType.WRITE, 'investments/autocredit');
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'investments');
      }
    );

    return () => unsubscribe();
  }, [user]);

  if (authLoading || (user && !userData)) {
    return (
      <div className="min-h-screen bg-[#070B14] flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
        <p className="text-xs font-medium tracking-wider text-slate-400">Loading your portfolio...</p>
      </div>
    );
  }

  if (!user || !userData) {
    navigate('/landing');
    return null;
  }

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-5 sm:gap-6 pb-20 pt-4 sm:pt-6 px-3.5 sm:px-6">
      {/* User Identity & Region Strip */}
      <div className="flex flex-wrap justify-between items-center gap-3 sm:gap-4 bg-[#0E1525] p-3.5 sm:p-5 rounded-2xl border border-slate-800/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center font-bold text-white text-sm sm:text-base shadow-lg shadow-blue-600/20 shrink-0">
            {userData.username.substring(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span>{countryInfo.flag}</span>
              <span className="truncate">{countryInfo.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-blue-400 font-semibold">{countryInfo.currency}</span>
            </div>
            <h1 className="text-base sm:text-xl font-display font-bold text-white tracking-tight truncate">
              {userData.username}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-medium tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>{activeUsersCount.toLocaleString()} Online</span>
          </div>
        </div>
      </div>

      {/* Main Balance Hero Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900 border border-blue-400/20 shadow-2xl p-5 sm:p-8"
      >
        <div className="absolute -top-12 -right-12 opacity-10 pointer-events-none">
          <Wallet className="w-56 h-56 text-white" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 sm:gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0 max-w-full">
              <p className="text-xs font-medium text-blue-100/80">
                Available Balance ({countryInfo.currency})
              </p>
              <h2 className="text-2xl sm:text-5xl font-mono font-bold text-white tracking-tight tabular-nums break-words">
                {formatCurrency(userData.balance, countryInfo.code)}
              </h2>
            </div>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-xs font-medium text-white shrink-0">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>{countryInfo.name} Wallet</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-1 sm:pt-2">
            <button
              onClick={() => navigate('/deposit')}
              className="py-3.5 min-h-[48px] px-4 sm:px-5 bg-white hover:bg-blue-50 text-slate-950 rounded-xl text-sm font-semibold shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <ArrowDownLeft className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Deposit</span>
            </button>
            <button
              onClick={() => navigate('/withdraw')}
              className="py-3.5 min-h-[48px] px-4 sm:px-5 bg-white/10 hover:bg-white/15 border border-white/20 text-white rounded-xl text-sm font-semibold active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" />
              <span>Withdraw</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Quick Action Bar */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-2.5">
        <QuickAction icon={<Zap className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400" />} label="Plans" onClick={() => navigate('/plans')} />
        <QuickAction icon={<ArrowDownLeft className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />} label="Deposit" onClick={() => navigate('/deposit')} />
        <QuickAction icon={<ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />} label="Withdraw" onClick={() => navigate('/withdraw')} />
        <QuickAction icon={<Banknote className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />} label="Loans" onClick={() => navigate('/loans')} />
        <QuickAction icon={<Users className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />} label="Refer" onClick={() => navigate('/referral')} />
        <QuickAction icon={<History className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300" />} label="History" onClick={() => navigate('/history')} />
        <QuickAction icon={<MessageSquare className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />} label="Support" onClick={() => navigate('/chat')} />
        <QuickAction icon={<UserCircle className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300" />} label="Profile" onClick={() => navigate('/profile')} />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div className="bg-[#0E1525] p-4 sm:p-6 rounded-2xl border border-slate-800/80 flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-medium text-slate-400">Total Lifetime Earnings</span>
            <p className="text-xl sm:text-2xl font-mono font-bold text-emerald-400 tabular-nums break-words">
              {formatCurrency(userData.totalEarnings, countryInfo.code)}
            </p>
            <span className="text-xs text-slate-500">Settled to wallet</span>
          </div>
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
        </div>

        <div className="bg-[#0E1525] p-4 sm:p-6 rounded-2xl border border-slate-800/80 flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-medium text-slate-400">Active Investment Cycles</span>
            <p className="text-xl sm:text-2xl font-mono font-bold text-white tabular-nums">
              {activeInvestments.length} <span className="text-sm font-sans font-medium text-slate-400">Running</span>
            </p>
            <span className="text-xs text-slate-500">Automated payout on completion</span>
          </div>
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <Clock className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
        </div>
      </div>

      {/* Active Investments */}
      <section className="space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-base font-bold text-white">Active Investment Cycles</h3>
            <p className="text-xs text-slate-400">Live countdowns for your running plans</p>
          </div>
          <Link
            to="/plans"
            className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1"
          >
            <span>Browse Plans</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {activeInvestments.length === 0 ? (
          <div className="bg-[#0E1525] border border-dashed border-slate-700 rounded-2xl p-10 text-center flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400">
              <Zap className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-sm">
              <p className="text-sm font-semibold text-white">No Active Plans Running</p>
              <p className="text-xs text-slate-400">
                Choose a {countryInfo.name} ({countryInfo.currency}) investment plan to begin earning automated returns.
              </p>
            </div>
            <button
              onClick={() => navigate('/plans')}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition-all"
            >
              Launch First Plan
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeInvestments.map((inv) => (
              <InvestmentCard key={inv.id} investment={inv} fallbackCountry={countryInfo.code} />
            ))}
          </div>
        )}
      </section>

      {/* Two-Column Lower Section: Live Market Chart + Capital Loan & Payout Feed */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <TradingChart />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Loan Callout */}
          <div className="bg-gradient-to-br from-[#0F2454] to-[#0B142B] border border-blue-500/25 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Banknote className="w-4 h-4" />
              <span>Freedom Capital Support</span>
            </div>
            <div className="space-y-1.5">
              <h4 className="text-xl font-display font-bold text-white">Need Starting Capital?</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Apply for up to <span className="text-white font-mono font-semibold">{formatCurrency(countryInfo.defaultMaxLoan, countryInfo.code)}</span> in investment leverage and repay from your plan profits.
              </p>
            </div>
            <button
              onClick={() => navigate('/loans')}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2"
            >
              <span>Apply for Capital Loan</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Live Regional & Global Payouts */}
          <div className="bg-[#0E1525] border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-white">Recent Network Settlements</h3>
              <span className="text-xs text-emerald-400 font-medium">Live</span>
            </div>
            <div className="flex flex-col gap-2.5">
              <AnimatePresence mode="popLayout">
                {activePayouts.map((payout) => (
                  <motion.div
                    key={payout.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    className="flex justify-between items-center bg-[#070B14] p-3.5 rounded-xl border border-slate-800/80"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {payout.countryFlag} {payout.name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {payout.action} · {payout.channel}
                        </p>
                      </div>
                    </div>
                    <span className="text-emerald-400 font-mono font-semibold text-xs tabular-nums shrink-0 pl-2">
                      {formatCurrency(payout.amount, payout.countryCode)}
                    </span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const QuickAction = ({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) => (
  <button
    onClick={onClick}
    className="flex flex-col items-center justify-center gap-1.5 sm:gap-2 p-2 sm:p-3 rounded-xl bg-[#0E1525] hover:bg-slate-800/80 border border-slate-800/80 transition-all active:scale-95 min-w-0"
  >
    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#070B14] flex items-center justify-center shrink-0">{icon}</div>
    <span className="text-[11px] sm:text-xs font-medium text-slate-300 truncate max-w-full text-center">{label}</span>
  </button>
);

const InvestmentCard: React.FC<{ investment: Investment; fallbackCountry: string }> = ({ investment, fallbackCountry }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const currencyRef = investment.currency || investment.country || fallbackCountry;

  useEffect(() => {
    const update = () => {
      const now = new Date().getTime();
      const endTime = investment.endsAt?.toDate?.() || new Date(investment.endsAt);
      const distance = endTime.getTime() - now;

      if (distance <= 0) {
        setTimeLeft('Completed');
      } else {
        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);
        const hh = (days * 24 + hours).toString().padStart(2, '0');
        setTimeLeft(`${hh}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
      }
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [investment]);

  return (
    <div className="bg-[#0E1525] rounded-2xl p-4 sm:p-5 border border-slate-800 flex items-center gap-3.5 sm:gap-4 min-w-0">
      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
        <div className={cn('w-5 h-5 border-2 border-blue-500 rounded-full', timeLeft !== 'Completed' && 'border-t-transparent animate-spin')} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center gap-2 mb-1.5">
          <p className="text-sm font-bold text-white truncate">{investment.planName}</p>
          <p className="text-blue-400 text-xs font-mono font-semibold tabular-nums shrink-0">{timeLeft}</p>
        </div>
        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
          <div className={cn('h-full bg-blue-500 rounded-full transition-all', timeLeft === 'Completed' ? 'w-full' : 'w-2/3')} />
        </div>
        <div className="flex flex-wrap justify-between items-center gap-1.5 mt-2 text-xs">
          <span className="text-slate-400 font-mono tabular-nums">Principal: {formatCurrency(investment.amount, currencyRef)}</span>
          <span className="text-emerald-400 font-mono font-semibold tabular-nums">+{formatCurrency(investment.profit, currencyRef)}</span>
        </div>
      </div>
    </div>
  );
};
