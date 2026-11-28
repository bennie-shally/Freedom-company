/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { doc, getDoc, addDoc, collection, serverTimestamp, updateDoc, increment } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { SystemSettings } from '../types';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import { getCountryConfig } from '../lib/countries';

export const WithdrawPage: React.FC = () => {
  const { user, userData, userCountry, countryInfo } = useAuth();
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [amount, setAmount] = useState('');
  const [selectedChannel, setSelectedChannel] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSettings = async () => {
      const snap = await getDoc(doc(db, 'settings', 'global'));
      if (snap.exists()) {
        setSettings(snap.data() as SystemSettings);
      }
    };
    fetchSettings();
  }, []);

  useEffect(() => {
    if (countryInfo.payoutChannels.length > 0 && !selectedChannel) {
      setSelectedChannel(countryInfo.payoutChannels[0]);
    }
  }, [countryInfo, selectedChannel]);

  const countryConfig = getCountryConfig(userCountry, settings);
  const minWithdrawalAllowed = Math.max(50, countryConfig.minWithdrawal || 50);
  const maxWithdrawalAllowed = countryConfig.maxWithdrawal || 100000;
  const feePercent = countryConfig.withdrawalFeePercent ?? 5;

  const amt = Number(amount) || 0;
  const fee = (amt * feePercent) / 100;
  const net = Math.max(0, amt - fee);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userData || !amount || !bankDetails) return;
    setErrorMsg('');

    const withdrawAmt = Number(amount);

    if (withdrawAmt < minWithdrawalAllowed) {
      setErrorMsg(`Minimum withdrawal for ${countryInfo.name} is ${formatCurrency(minWithdrawalAllowed, countryInfo.code)}.`);
      return;
    }

    if (withdrawAmt > maxWithdrawalAllowed) {
      setErrorMsg(`Maximum withdrawal per request is ${formatCurrency(maxWithdrawalAllowed, countryInfo.code)}.`);
      return;
    }

    if (withdrawAmt > userData.balance) {
      setErrorMsg('Insufficient balance for this withdrawal amount.');
      return;
    }

    setLoading(true);
    try {
      const formattedDetails = selectedChannel ? `[${selectedChannel}] ${bankDetails}` : bankDetails;

      await addDoc(collection(db, 'withdrawals'), {
        userId: user.uid,
        username: userData.username,
        country: userCountry,
        currency: countryInfo.currency,
        amount: withdrawAmt,
        fee,
        netAmount: net,
        bankDetails: formattedDetails,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'users', user.uid), {
        balance: increment(-withdrawAmt),
      });

      setStatus('success');
      setTimeout(() => navigate('/dashboard'), 2200);
    } catch (err: any) {
      console.error('Withdrawal error:', err);
      handleFirestoreError(err, OperationType.WRITE, 'withdrawals');
      setErrorMsg('Failed to submit withdrawal. Please check your details.');
      setStatus('error');
    } finally {
      setLoading(false);
    }
  };

  if (status === 'success') {
    return (
      <div className="p-6 h-[70vh] flex flex-col items-center justify-center text-center gap-4">
        <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl flex items-center justify-center text-emerald-400">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h2 className="text-2xl font-display font-bold text-white">Withdrawal Requested</h2>
        <p className="text-sm text-slate-400 max-w-md">
          Your payout of {formatCurrency(net, countryInfo.code)} is queued for processing to your {selectedChannel || countryInfo.name} account.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-6 sm:gap-8 pb-24 pt-4 sm:pt-6 px-3.5 sm:px-6 text-white">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-400">
          <span>{countryInfo.flag}</span>
          <span>{countryInfo.name} Payouts</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{countryInfo.currency}</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-display font-bold tracking-tight">Withdraw Funds</h1>
        <p className="text-xs sm:text-sm text-slate-400">
          Withdraw earnings directly to your local {countryInfo.name} payout channel in {countryInfo.currency}.
        </p>
      </div>

      <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <span className="text-xs text-slate-400 block mb-1">Available {countryInfo.currency} Balance</span>
          <span className="text-2xl sm:text-4xl font-mono font-bold text-white tabular-nums break-words">
            {formatCurrency(userData?.balance || 0, countryInfo.code)}
          </span>
        </div>
        <div className="text-left sm:text-right text-xs text-slate-400 shrink-0">
          <span className="block">Fee: {feePercent}%</span>
          <span className="block">Min: {formatCurrency(minWithdrawalAllowed, countryInfo.code)}</span>
        </div>
      </div>

      <form onSubmit={handleWithdraw} className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 sm:space-y-6">
        {/* Preferred Channel Selector */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 block">Payout Channel</label>
          <div className="flex flex-wrap gap-2">
            {countryInfo.payoutChannels.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setSelectedChannel(ch)}
                className={cn(
                  'px-3.5 py-2 min-h-[40px] rounded-xl border text-xs font-semibold transition-all',
                  selectedChannel === ch
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-white'
                )}
              >
                {ch}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 block">
            Withdrawal Amount ({countryInfo.currency})
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg sm:text-xl font-mono font-bold text-blue-400">
              {countryInfo.symbol}
            </span>
            <input
              type="number"
              required
              placeholder={`${minWithdrawalAllowed}`}
              className="w-full bg-[#070B14] border border-slate-800 focus:border-blue-500 rounded-xl py-3.5 sm:py-4 pl-12 pr-4 text-white text-xl sm:text-2xl font-mono font-bold outline-none tabular-nums transition-colors"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs pt-1">
            <span className="text-slate-400">Fee ({feePercent}%): {formatCurrency(fee, countryInfo.code)}</span>
            <span className="text-emerald-400 font-mono font-semibold tabular-nums">
              Net Received: {formatCurrency(net, countryInfo.code)}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 block">
            Your {selectedChannel || countryInfo.name} Account Details
          </label>
          <textarea
            required
            placeholder={countryInfo.withdrawPlaceholder}
            className="w-full bg-[#070B14] border border-slate-800 focus:border-blue-500 rounded-xl p-4 text-white text-sm outline-none h-28 resize-none leading-relaxed transition-colors placeholder:text-slate-500"
            value={bankDetails}
            onChange={(e) => setBankDetails(e.target.value)}
          />
        </div>

        <div className="p-4 bg-[#070B14] rounded-xl border border-slate-800 flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-400 leading-relaxed">
            Limits: {formatCurrency(minWithdrawalAllowed, countryInfo.code)} min – {formatCurrency(maxWithdrawalAllowed, countryInfo.code)} max · Processing time: 1–24 hours.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <button
          disabled={loading || !amount || !bankDetails || Number(amount) > (userData?.balance || 0)}
          className="w-full min-h-[48px] py-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl shadow-lg shadow-blue-600/20 active:scale-[0.99] transition-all disabled:opacity-50"
        >
          {loading ? 'Submitting Request...' : 'Request Withdrawal'}
        </button>
      </form>
    </div>
  );
};
