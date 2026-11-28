/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ShieldCheck, AlertCircle, MessageSquare, Download } from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';

export const LoanProcessingPage: React.FC = () => {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const { countryInfo } = useAuth();
  const [progress, setProgress] = useState(0);
  const [loan, setLoan] = useState<any>(null);
  const [isCompleted, setIsCompleted] = useState(false);

  useEffect(() => {
    if (!applicationId) return;

    const fetchLoan = async () => {
      const docRef = doc(db, 'loanApplications', applicationId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setLoan(docSnap.data());
      }
    };

    fetchLoan();

    const duration = 7000;
    const interval = 50;
    const increment = 100 / (duration / interval);

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setIsCompleted(true);
          return 100;
        }
        let currentIncrement = increment;
        if (prev >= 98) currentIncrement = 0.06;
        else if (prev >= 94) currentIncrement = 0.18;
        return Math.min(prev + currentIncrement, 100);
      });
    }, interval);

    return () => clearInterval(timer);
  }, [applicationId]);

  if (!loan && progress < 5) {
    return (
      <div className="min-h-screen bg-[#070B14] flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-400">Verifying loan application...</p>
      </div>
    );
  }

  const currencyRef = loan?.currency || loan?.country || countryInfo.code;
  const depositAmount = (loan?.amountRequested || 0) * 0.1;

  return (
    <div className="min-h-screen bg-[#070B14] flex flex-col items-center justify-center py-8 sm:py-12 px-4 sm:px-6 overflow-x-clip">
      {!isCompleted ? (
        <div className="flex flex-col items-center gap-8 w-full max-w-sm">
          <div className="relative w-56 h-56 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90">
              <circle cx="112" cy="112" r="102" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="8" />
              <motion.circle
                cx="112"
                cy="112"
                r="102"
                fill="none"
                stroke={progress >= 98 ? '#f59e0b' : '#2563eb'}
                strokeWidth="10"
                strokeDasharray="640.88"
                strokeDashoffset={640.88 * (1 - progress / 100)}
                strokeLinecap="round"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={cn('text-5xl font-mono font-bold tabular-nums', progress >= 98 ? 'text-amber-400' : 'text-white')}>
                {Math.floor(progress)}%
              </span>
              <p className="text-xs text-slate-400 mt-1">Processing</p>
            </div>
          </div>

          <div className="text-center space-y-2">
            <h2 className="text-lg font-display font-bold text-white">Verification in Progress</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Reviewing your {countryInfo.name} disbursement details for {formatCurrency(loan?.amountRequested || 0, currencyRef)}...
            </p>
          </div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md flex flex-col gap-5"
        >
          <div className="bg-[#0E1525] border border-amber-500/30 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-400 border border-amber-500/25 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-display font-bold text-white">Account Verification Required</h2>
                <p className="text-xs text-amber-400 font-medium">Action Needed Before Release</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Your loan application has been pre-approved. To complete disbursement to your {loan?.bankName} account, please complete the security deposit verification below.
            </p>

            <div className="space-y-3 pt-4 border-t border-slate-800 text-xs">
              <DetailRow label="Applicant" value={loan?.fullName} />
              <DetailRow label="Channel" value={loan?.bankName} />
              <DetailRow label="Account" value={loan?.accountNumber} />
              <DetailRow label="Loan Amount" value={formatCurrency(loan?.amountRequested || 0, currencyRef)} highlight />
            </div>
          </div>

          <div className="bg-[#0E1525] border border-blue-500/30 rounded-2xl p-5 flex items-start gap-3.5">
            <div className="p-2.5 bg-blue-600 rounded-xl text-white shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-blue-400">10% Security Deposit Required</p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Deposit <span className="text-white font-mono font-bold tabular-nums">{formatCurrency(depositAmount, currencyRef)}</span> to verify your account and initiate release.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <button
              onClick={() => navigate('/deposit')}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl flex items-center justify-center gap-2 text-sm shadow-lg transition-all"
            >
              <span>Complete Verification Deposit</span>
              <Download className="w-4 h-4" />
            </button>

            <button
              onClick={() => navigate('/chat')}
              className="w-full py-3.5 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-400 font-semibold rounded-xl flex items-center justify-center gap-2 border border-emerald-500/25 text-xs transition-all"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Contact Live Support</span>
            </button>

            <button
              onClick={() => navigate('/dashboard')}
              className="w-full py-2 text-slate-400 hover:text-white text-xs font-medium transition-colors"
            >
              Return to Dashboard
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};

const DetailRow = ({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) => (
  <div className="flex items-start justify-between gap-4">
    <span className="text-slate-400 shrink-0">{label}</span>
    <span className={cn('font-semibold text-right min-w-0 break-words', highlight ? 'text-blue-400 font-mono tabular-nums' : 'text-white')}>
      {value}
    </span>
  </div>
);
