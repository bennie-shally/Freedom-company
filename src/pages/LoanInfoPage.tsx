/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Banknote, ShieldCheck, Zap, CheckCircle2, ChevronRight, TrendingUp, Scale } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { COUNTRIES } from '../lib/countries';
import { formatCurrency } from '../lib/utils';

export const LoanInfoPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, countryInfo: authCountryInfo } = useAuth();

  // Default to US Dollar on public LoanInfoPage (matching Landing Page), or user's country if logged in
  const displayCountry = user ? authCountryInfo : COUNTRIES.US;

  return (
    <div className="min-h-screen bg-[#070B14] text-white px-4 sm:px-6 py-8 sm:py-10 flex flex-col items-center overflow-x-clip">
      <div className="w-full max-w-3xl space-y-8 sm:space-y-10 min-w-0">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => navigate(-1)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-900 rounded-xl border border-slate-800 text-slate-300 hover:text-white transition-colors shrink-0"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-sm font-display font-bold text-white truncate">Freedom Capital Program</span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-4"
        >
          <div className="w-14 h-14 sm:w-16 sm:h-16 bg-blue-500/15 rounded-2xl flex items-center justify-center border border-blue-500/25 text-blue-400 mx-auto">
            <Banknote className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <h1 className="text-2xl sm:text-5xl font-display font-bold tracking-tight leading-tight">
            Grow Your Portfolio With Capital Support
          </h1>
          <p className="text-slate-400 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
            Freedom Company provides structured internal capital loans in {displayCountry.currency} so members can initiate high-yield investment cycles even with zero starting savings.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-4 sm:gap-5">
          <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3 min-w-0">
            <div className="w-11 h-11 bg-blue-500/10 rounded-xl flex items-center justify-center text-blue-400 border border-blue-500/20">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white">Zero Initial Capital Required</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Members with ambition can request internal investment capital directly after registration, unlocked in your selected country currency.
            </p>
          </div>

          <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3 min-w-0">
            <div className="w-11 h-11 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-400 border border-emerald-500/20">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white">Repay From Earned Profit</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Your loan capital funds an active investment tier. Once your cycle matures, settle the principal from realized gains and keep the profit.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
          <div className="p-5 sm:p-6 bg-[#0E1525] border border-slate-800 rounded-2xl text-center min-w-0">
            <p className="text-xs text-slate-400 mb-1">Minimum Loan</p>
            <p className="text-xl sm:text-2xl font-mono font-bold text-white tabular-nums break-words">
              {formatCurrency(displayCountry.loanTiers[0]?.amount || displayCountry.defaultMinLoan, displayCountry.code)}
            </p>
          </div>
          <div className="p-5 sm:p-6 bg-[#0E1525] border border-slate-800 rounded-2xl text-center min-w-0">
            <p className="text-xs text-slate-400 mb-1">Maximum Loan</p>
            <p className="text-xl sm:text-2xl font-mono font-bold text-blue-400 tabular-nums break-words">
              {formatCurrency(displayCountry.defaultMaxLoan, displayCountry.code)}
            </p>
          </div>
        </div>

        <div className="grid gap-3">
          <TrustBadge icon={<ShieldCheck className="w-5 h-5" />} text="Multi-Country Compliant Infrastructure (USD · PHP · EUR · GBP)" />
          <TrustBadge icon={<CheckCircle2 className="w-5 h-5" />} text="Fast Underwriting & Direct Local Currency Disbursement" />
          <TrustBadge icon={<Scale className="w-5 h-5" />} text="Transparent Repayment Terms With No Hidden Fees" />
        </div>

        <button
          onClick={() => navigate(user ? '/loans' : '/register')}
          className="w-full min-h-[48px] py-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl flex items-center justify-center gap-2 shadow-xl shadow-blue-600/20 transition-all text-sm"
        >
          <span>{user ? 'View Available Loan Tiers' : 'Create Free Account'}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const TrustBadge = ({ icon, text }: { icon: React.ReactNode; text: string }) => (
  <div className="flex items-center gap-3.5 bg-[#0E1525] border border-slate-800 p-4 rounded-xl">
    <div className="text-blue-400 shrink-0">{icon}</div>
    <span className="text-sm font-medium text-slate-200">{text}</span>
  </div>
);
