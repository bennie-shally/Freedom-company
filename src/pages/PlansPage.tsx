/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { collection, addDoc, serverTimestamp, doc, updateDoc, increment, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency } from '../lib/utils';
import { motion } from 'motion/react';
import { Shield, ArrowRight, Info, AlertCircle, Clock, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { InvestmentPlan } from '../types';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';

export const PlansPage: React.FC = () => {
  const { userData, user, userCountry, countryInfo } = useAuth();
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [amounts, setAmounts] = useState<{ [key: string]: number }>({});
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info'; message: string; actionLabel?: string; actionPath?: string } | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchPlans = async () => {
      setFetching(true);
      try {
        const snap = await getDocs(collection(db, 'investment_plans'));
        if (!snap.empty) {
          const allPlans = snap.docs.map((docSnap) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              ...data,
              profitAmount: data.profitAmount || (data.minAmount * (data.profitPercent || 0)) / 100 || 0,
            } as InvestmentPlan;
          });

          // Filter plans configured for the user's country (or universal 'ALL', or legacy un-tagged plans for PH)
          const countryPlans = allPlans.filter((p) => {
            if (p.country === userCountry) return true;
            if (p.country === 'ALL') return true;
            if (!p.country && userCountry === 'PH') return true;
            return false;
          });

          const sortedPlans = [...countryPlans].sort((a, b) => {
            const timeA = a.createdAt ? (a.createdAt.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime()) : 0;
            const timeB = b.createdAt ? (b.createdAt.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt).getTime()) : 0;
            if (timeA !== timeB) return timeA - timeB;
            return (a.minAmount || 0) - (b.minAmount || 0);
          });

          setPlans(sortedPlans);

          const initialAmounts: { [key: string]: number } = {};
          sortedPlans.forEach((p) => {
            initialAmounts[p.id] = p.minAmount;
          });
          setAmounts(initialAmounts);
        } else {
          setPlans([]);
        }
      } catch (err: any) {
        handleFirestoreError(err, OperationType.LIST, 'investment_plans');
      } finally {
        setFetching(false);
      }
    };
    fetchPlans();
  }, [userCountry]);

  const handleInvest = async (plan: InvestmentPlan) => {
    if (!userData || !user) return;
    setFeedback(null);

    const amount = amounts[plan.id] || plan.minAmount;

    if (amount < plan.minAmount) {
      setFeedback({
        type: 'error',
        message: `Minimum investment for ${plan.name} is ${formatCurrency(plan.minAmount, countryInfo.code)}.`,
      });
      return;
    }

    if (amount > plan.maxAmount) {
      setFeedback({
        type: 'error',
        message: `Maximum investment for ${plan.name} is ${formatCurrency(plan.maxAmount, countryInfo.code)}.`,
      });
      return;
    }

    if (userData.balance < amount) {
      setFeedback({
        type: 'error',
        message: `Insufficient balance (${formatCurrency(userData.balance, countryInfo.code)}). Please deposit funds first.`,
        actionLabel: 'Go to Deposit',
        actionPath: '/deposit',
      });
      return;
    }

    setLoading(true);
    try {
      const ratio = amount / (plan.minAmount || 1);
      const profit = Math.floor((plan.profitAmount || 0) * ratio);
      const totalReturn = amount + profit;
      const startedAt = new Date();

      let durationMs = 0;
      if (plan.durationHours) durationMs = plan.durationHours * 60 * 60 * 1000;
      else if (plan.durationDays) durationMs = plan.durationDays * 24 * 60 * 60 * 1000;

      const endsAt = new Date(startedAt.getTime() + durationMs);

      await addDoc(collection(db, 'investments'), {
        userId: user.uid,
        planName: plan.name,
        country: userCountry,
        currency: countryInfo.currency,
        amount,
        profit: isNaN(profit) ? 0 : profit,
        totalReturn: isNaN(totalReturn) ? 0 : totalReturn,
        startedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        endsAt,
        status: 'running',
      });

      await updateDoc(doc(db, 'users', user.uid), {
        balance: increment(-amount),
      });

      navigate('/dashboard');
    } catch (err: any) {
      console.error('Investment error:', err);
      handleFirestoreError(err, OperationType.WRITE, 'investments');
      setFeedback({ type: 'error', message: 'Failed to process investment. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6 sm:gap-8 pb-20 pt-4 sm:pt-6 px-3.5 sm:px-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-400">
            <span>{countryInfo.flag}</span>
            <span>{countryInfo.name} Plans</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{countryInfo.currency}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-display font-bold text-white tracking-tight">
            Investment Plans
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-xl">
            Select a plan configured for {countryInfo.name}. Profit scales proportionally with your chosen investment amount.
          </p>
        </div>

        <div className="bg-[#0E1525] border border-slate-800 px-4 py-3 rounded-xl flex items-center gap-3 self-start sm:self-auto max-w-full">
          <Wallet className="w-4 h-4 text-blue-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400">Available Wallet</p>
            <p className="text-sm font-mono font-bold text-white tabular-nums break-words">
              {formatCurrency(userData?.balance || 0, countryInfo.code)}
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-rose-300 text-xs sm:text-sm min-w-0">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span className="break-words">{feedback.message}</span>
          </div>
          {feedback.actionPath && (
            <button
              onClick={() => navigate(feedback.actionPath!)}
              className="px-4 py-2 min-h-[40px] bg-white text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors shrink-0"
            >
              {feedback.actionLabel}
            </button>
          )}
        </div>
      )}

      {fetching ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-[#0E1525] border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="bg-[#0E1525] border border-dashed border-slate-700 rounded-2xl p-12 text-center flex flex-col items-center gap-4">
          <Shield className="w-10 h-10 text-slate-500" />
          <div className="space-y-1 max-w-md">
            <h3 className="text-base font-bold text-white">
              No Active Plans for {countryInfo.name} ({countryInfo.currency}) Yet
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              The administrator has not published regional plans for {countryInfo.name} yet. Please check back shortly or contact support for assistance.
            </p>
          </div>
          <button
            onClick={() => navigate('/chat')}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition-colors"
          >
            Message Support
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {plans.map((plan) => {
            const currentAmt = amounts[plan.id] || plan.minAmount;
            const projectedProfit = Math.floor((currentAmt / (plan.minAmount || 1)) * (plan.profitAmount || 0));
            const durationHours = plan.durationHours || (plan.durationDays ? plan.durationDays * 24 : 8);

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-[#0E1525] border border-slate-800 hover:border-blue-500/40 p-4 sm:p-6 transition-all flex flex-col gap-5 sm:gap-6 shadow-xl min-w-0"
              >
                <div className="flex justify-between items-start gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-blue-400 font-medium">
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{countryInfo.flag} {countryInfo.currency} Plan</span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-display font-bold text-white tracking-tight break-words">{plan.name}</h3>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-200 bg-slate-900 border border-slate-700 px-2.5 sm:px-3 py-1.5 rounded-lg shrink-0">
                    <Clock className="w-3.5 h-3.5 text-blue-400" />
                    <span>{durationHours}H Term</span>
                  </div>
                </div>

                {/* Profit & Limits */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 py-4 border-y border-slate-800">
                  <div className="min-w-0">
                    <span className="text-xs text-slate-400 block mb-1">Projected Profit</span>
                    <span className="text-xl sm:text-2xl font-mono font-bold text-emerald-400 tabular-nums break-words">
                      +{formatCurrency(projectedProfit, countryInfo.code)}
                    </span>
                  </div>
                  <div className="text-left sm:text-right min-w-0">
                    <span className="text-xs text-slate-400 block mb-1">Allowed Range</span>
                    <span className="text-xs sm:text-sm font-mono font-semibold text-slate-200 tabular-nums break-words">
                      {formatCurrency(plan.minAmount, countryInfo.code)} – {formatCurrency(plan.maxAmount, countryInfo.code)}
                    </span>
                  </div>
                </div>

                {/* Amount Input */}
                <div className="space-y-3">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                      <span className="text-lg font-mono font-bold text-blue-400">{countryInfo.symbol}</span>
                    </div>
                    <input
                      type="number"
                      value={amounts[plan.id] ?? ''}
                      onChange={(e) => setAmounts({ ...amounts, [plan.id]: Number(e.target.value) })}
                      placeholder={`Min: ${plan.minAmount}`}
                      className="w-full bg-[#070B14] border border-slate-800 focus:border-blue-500 rounded-xl py-3.5 pl-12 pr-4 text-lg font-mono font-bold text-white outline-none tabular-nums transition-colors"
                    />
                  </div>
                  <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setAmounts({ ...amounts, [plan.id]: plan.minAmount })}
                      className="text-slate-400 hover:text-white underline underline-offset-4 decoration-slate-700 transition-colors"
                    >
                      Use Minimum ({formatCurrency(plan.minAmount, countryInfo.code)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmounts({ ...amounts, [plan.id]: Math.min(userData?.balance || 0, plan.maxAmount) })}
                      className="text-slate-400 hover:text-white underline underline-offset-4 decoration-slate-700 transition-colors"
                    >
                      Max Available
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => handleInvest(plan)}
                  disabled={loading}
                  className="w-full min-h-[48px] py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-sm shadow-lg shadow-blue-600/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <span>Invest Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </div>
      )}

      <div className="bg-[#0E1525] rounded-2xl p-5 border border-slate-800/80 flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center shrink-0 text-blue-400">
          <Info className="w-5 h-5" />
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Automated Settlement: Your principal and earned profit are credited directly to your {countryInfo.currency} wallet when the plan duration finishes.
        </p>
      </div>
    </div>
  );
};
