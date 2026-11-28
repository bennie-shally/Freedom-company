/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Banknote, ArrowRight, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';

export const LoansPage: React.FC = () => {
  const navigate = useNavigate();
  const { countryInfo } = useAuth();

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-8 pb-24 pt-6 px-4 sm:px-6 text-white">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium text-blue-400">
          <span>{countryInfo.flag}</span>
          <span>Freedom Capital Credit</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{countryInfo.currency}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight">Capital Loan Tiers</h1>
        <p className="text-sm text-slate-400 max-w-xl">
          Apply for instant capital in {countryInfo.currency} to fund your investment plans and repay directly from realized returns.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-[#0E1525] border border-slate-800 p-5 rounded-2xl">
          <p className="text-xs text-slate-400 mb-1">Maximum Allocation</p>
          <p className="text-xl sm:text-2xl font-mono font-bold text-white tabular-nums">
            {formatCurrency(countryInfo.defaultMaxLoan, countryInfo.code)}
          </p>
        </div>
        <div className="bg-[#0E1525] border border-slate-800 p-5 rounded-2xl">
          <p className="text-xs text-slate-400 mb-1">Disbursement Channels</p>
          <p className="text-base sm:text-lg font-semibold text-emerald-400 truncate">
            {countryInfo.payoutChannels.slice(0, 2).join(' · ')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {countryInfo.loanTiers.map((plan) => (
          <motion.div
            key={plan.amount}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-[#0E1525] border border-slate-800 hover:border-blue-500/40 p-6 flex flex-col justify-between gap-6 transition-all shadow-xl"
          >
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-1.5">
                <h3 className="text-2xl sm:text-3xl font-mono font-bold text-white tabular-nums">
                  {formatCurrency(plan.amount, countryInfo.code)}
                </h3>
                <div className="flex items-center gap-3 text-xs font-medium">
                  <span className="text-emerald-400">{plan.interest} APR</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-blue-400">{plan.duration}</span>
                </div>
              </div>
              <div className="w-11 h-11 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-center justify-center text-blue-400 shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
            </div>

            <div className="space-y-2 py-4 border-y border-slate-800">
              {plan.features.map((f) => (
                <div key={f} className="flex items-center gap-2.5 text-xs text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{f}</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => navigate(`/loans/apply/${plan.amount}`)}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-sm active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              <span>Apply for {formatCurrency(plan.amount, countryInfo.code)}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
