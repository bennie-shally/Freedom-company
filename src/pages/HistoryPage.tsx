/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, cn } from '../lib/utils';
import { ArrowDownLeft, ArrowUpRight, TrendingUp, History, Banknote } from 'lucide-react';
import { format } from 'date-fns';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';

type Tab = 'all' | 'deposits' | 'withdrawals' | 'investments' | 'loans';

export const HistoryPage: React.FC = () => {
  const { user, countryInfo } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const unsubs: (() => void)[] = [];

    if (activeTab === 'all') {
      const collections = ['investments', 'deposits', 'withdrawals', 'loanApplications'];
      const collectionResults: Record<string, any[]> = {};

      collections.forEach((col) => {
        const q = query(collection(db, col), where('userId', '==', user.uid), limit(50));

        const unsub = onSnapshot(
          q,
          (snapshot) => {
            const mapped = snapshot.docs.map((docSnap) => ({
              id: docSnap.id,
              type: col === 'loanApplications' ? 'loans' : col,
              ...docSnap.data(),
            }));
            collectionResults[col] = mapped;

            const merged = Object.values(collectionResults)
              .flat()
              .sort((a, b) => {
                const timeA = a.createdAt?.toMillis?.() || 0;
                const timeB = b.createdAt?.toMillis?.() || 0;
                return timeB - timeA;
              });

            setData(merged);
            setLoading(false);
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, col);
            if (Object.keys(collectionResults).length === 0) setLoading(false);
          }
        );
        unsubs.push(unsub);
      });
    } else {
      const col = activeTab === 'loans' ? 'loanApplications' : activeTab;
      const q = query(collection(db, col), where('userId', '==', user.uid), limit(50));

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const sorted = snapshot.docs
            .map((docSnap) => ({ id: docSnap.id, type: activeTab, ...docSnap.data() }))
            .sort((a: any, b: any) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setData(sorted);
          setLoading(false);
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, col);
          setLoading(false);
        }
      );
      unsubs.push(unsub);
    }

    return () => unsubs.forEach((u) => u());
  }, [user, activeTab]);

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-5 sm:gap-6 pb-24 pt-5 sm:pt-6 px-3.5 sm:px-6 text-white overflow-x-clip">
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-400">
          <span>{countryInfo.flag}</span>
          <span>{countryInfo.name} Ledger</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{countryInfo.currency}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight break-words">Transaction History</h1>
      </div>

      <div className="flex gap-1.5 p-1 bg-[#0E1525] rounded-xl border border-slate-800 no-scrollbar overflow-x-auto max-w-full">
        <TabButton active={activeTab === 'all'} label="All" onClick={() => setActiveTab('all')} />
        <TabButton active={activeTab === 'investments'} label="Plans" onClick={() => setActiveTab('investments')} />
        <TabButton active={activeTab === 'deposits'} label="Deposits" onClick={() => setActiveTab('deposits')} />
        <TabButton active={activeTab === 'withdrawals'} label="Withdrawals" onClick={() => setActiveTab('withdrawals')} />
        <TabButton active={activeTab === 'loans'} label="Loans" onClick={() => setActiveTab('loans')} />
      </div>

      <section className="flex flex-col gap-3 min-w-0">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-8 h-8 border-2 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
            <p className="text-xs font-medium text-slate-400">Loading history...</p>
          </div>
        ) : data.length === 0 ? (
          <div className="bg-[#0E1525] border border-dashed border-slate-700 rounded-2xl p-8 sm:p-12 text-center flex flex-col items-center gap-4">
            <History className="w-8 h-8 text-slate-500" />
            <p className="text-sm text-slate-400">No transactions recorded yet.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {data.map((item) => (
              <TransactionItem key={item.id} item={item} fallbackCountry={countryInfo.code} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

const TabButton = ({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) => (
  <button
    onClick={onClick}
    className={cn(
      'px-3.5 sm:px-4 min-h-[40px] py-2 rounded-lg text-xs font-semibold transition-all shrink-0',
      active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
    )}
  >
    {label}
  </button>
);

const TransactionItem: React.FC<{ item: any; fallbackCountry: string }> = ({ item, fallbackCountry }) => {
  const getIcon = () => {
    if (item.type === 'deposits') return <ArrowDownLeft className="w-4 h-4" />;
    if (item.type === 'withdrawals') return <ArrowUpRight className="w-4 h-4" />;
    if (item.type === 'loans') return <Banknote className="w-4 h-4" />;
    return <TrendingUp className="w-4 h-4" />;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
      case 'completed':
        return 'text-emerald-400';
      case 'pending':
      case 'running':
      case 'processing':
        return 'text-blue-400';
      case 'rejected':
        return 'text-rose-400';
      default:
        return 'text-slate-400';
    }
  };

  const amount = item.amount || item.amountRequested || item.totalReturn || 0;
  const currencyRef = item.currency || item.country || fallbackCountry;
  const itemName =
    item.planName ||
    (item.type === 'deposits'
      ? item.paymentMethod
        ? `Deposit · ${item.paymentMethod}`
        : 'Deposit'
      : item.type === 'withdrawals'
      ? 'Withdrawal'
      : 'Loan Application');
  const dateField = item.createdAt || item.startedAt;
  const date = dateField ? format(dateField.toDate?.() || new Date(dateField), 'MMM dd, hh:mm a') : 'Pending';

  return (
    <div className="bg-[#0E1525] border border-slate-800 p-3.5 sm:p-4 rounded-xl flex items-center justify-between gap-3 sm:gap-4 min-w-0">
      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
            item.type === 'withdrawals'
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
              : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
          )}
        >
          {getIcon()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-sm text-white truncate">{itemName}</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span className={cn('font-medium capitalize', getStatusColor(item.status))}>{item.status}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{date}</span>
          </div>
        </div>
      </div>

      <div className="text-right shrink-0 max-w-[44%]">
        <span className="font-mono font-bold text-xs sm:text-sm text-white tabular-nums block break-words">
          {formatCurrency(amount, currencyRef)}
        </span>
        <span className="text-[11px] font-mono text-slate-500">#{item.id.substring(0, 6)}</span>
      </div>
    </div>
  );
};
