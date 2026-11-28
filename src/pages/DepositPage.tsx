/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { doc, getDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { uploadToCloudinary } from '../lib/cloudinary';
import { useNavigate } from 'react-router-dom';
import { Copy, Upload, CheckCircle2, AlertCircle, Check, CreditCard } from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { SystemSettings } from '../types';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import { getCountryConfig } from '../lib/countries';

export const DepositPage: React.FC = () => {
  const { user, userData, userCountry, countryInfo } = useAuth();
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [selectedMethodIdx, setSelectedMethodIdx] = useState(0);
  const [amount, setAmount] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'global'));
        if (snap.exists()) {
          setSettings(snap.data() as SystemSettings);
        }
      } catch (err: any) {
        handleFirestoreError(err, OperationType.GET, 'settings/global');
      }
    };
    fetchSettings();
  }, []);

  const countryConfig = getCountryConfig(userCountry, settings);
  const activeMethods = countryConfig.paymentMethods.filter((m) => m.isActive);
  const methodsToRender = activeMethods.length > 0 ? activeMethods : countryConfig.paymentMethods;
  const activeMethod = methodsToRender[selectedMethodIdx] || methodsToRender[0];

  // Firestore rules enforce amount >= 50
  const minDepositAllowed = Math.max(50, countryConfig.minDeposit || 50);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
    }
  };

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !file || !user || !userData) return;
    setErrorMsg('');

    const numAmount = Number(amount);
    if (numAmount < minDepositAllowed) {
      setErrorMsg(`Minimum deposit for ${countryInfo.name} is ${formatCurrency(minDepositAllowed, countryInfo.code)}.`);
      return;
    }

    setLoading(true);
    try {
      const proofUrl = await uploadToCloudinary(file);

      await addDoc(collection(db, 'deposits'), {
        userId: user.uid,
        username: userData.username,
        country: userCountry,
        currency: countryInfo.currency,
        paymentMethod: activeMethod?.name || 'Local Transfer',
        amount: numAmount,
        proofUrl,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      setStatus('success');
      setTimeout(() => navigate('/dashboard'), 2200);
    } catch (err: any) {
      console.error('Deposit error:', err);
      handleFirestoreError(err, OperationType.WRITE, 'deposits');
      setErrorMsg('Unable to submit deposit. Please verify your amount and receipt image.');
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
        <h2 className="text-2xl font-display font-bold text-white">Deposit Submitted</h2>
        <p className="text-sm text-slate-400 max-w-md">
          Your {formatCurrency(Number(amount), countryInfo.code)} transfer via {activeMethod?.name} is awaiting verification. Funds are typically credited within 5–15 minutes.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-6 sm:gap-8 pb-24 pt-4 sm:pt-6 px-3.5 sm:px-6 text-white">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-400">
          <span>{countryInfo.flag}</span>
          <span>{countryInfo.name} Deposit Gateway</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{countryInfo.currency}</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-display font-bold tracking-tight">Deposit Funds</h1>
        <p className="text-xs sm:text-sm text-slate-400">
          Select an authorized {countryInfo.name} payment method below, send your transfer in {countryInfo.currency}, and upload your receipt.
        </p>
      </div>

      {/* Step 1: Country Payment Methods */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-300">01. Select Payment Method</h2>
          <span className="text-xs text-slate-400">Min: {formatCurrency(minDepositAllowed, countryInfo.code)}</span>
        </div>

        {methodsToRender.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {methodsToRender.map((method, idx) => (
              <button
                key={method.id}
                type="button"
                onClick={() => setSelectedMethodIdx(idx)}
                className={cn(
                  'px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-semibold transition-all flex items-center gap-2',
                  selectedMethodIdx === idx
                    ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20'
                    : 'bg-[#0E1525] border-slate-800 text-slate-400 hover:text-white'
                )}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span>{method.name}</span>
              </button>
            ))}
          </div>
        )}

        {activeMethod && (
          <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
              <div className="min-w-0">
                <p className="text-base font-bold text-white truncate">{activeMethod.name}</p>
                {activeMethod.bankOrNetwork && (
                  <p className="text-xs text-blue-400 font-medium mt-0.5 break-words">{activeMethod.bankOrNetwork}</p>
                )}
              </div>
              <span className="text-xs font-semibold text-emerald-400 shrink-0">Active Gateway</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="bg-[#070B14] p-3.5 sm:p-4 rounded-xl border border-slate-800 flex items-center justify-between gap-3 min-w-0">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400 mb-0.5">Account / Wallet / IBAN</p>
                  <p className="text-xs sm:text-sm font-mono font-bold text-white break-all">{activeMethod.accountNumber}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('number', activeMethod.accountNumber)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-blue-400 rounded-lg transition-colors shrink-0"
                  title="Copy account number"
                >
                  {copiedField === 'number' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              <div className="bg-[#070B14] p-3.5 sm:p-4 rounded-xl border border-slate-800 flex items-center justify-between gap-3 min-w-0">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400 mb-0.5">Account Holder</p>
                  <p className="text-xs sm:text-sm font-bold text-white break-words">{activeMethod.accountName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('name', activeMethod.accountName)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-blue-400 rounded-lg transition-colors shrink-0"
                  title="Copy account name"
                >
                  {copiedField === 'name' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {activeMethod.instructions && (
              <p className="text-xs text-slate-400 leading-relaxed">{activeMethod.instructions}</p>
            )}
          </div>
        )}
      </section>

      {/* Step 2: Verification Form */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-300">02. Transfer Proof & Amount</h2>

        <form onSubmit={handleSubmit} className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 sm:space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-400 block">
              Transfer Amount ({countryInfo.currency})
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg sm:text-xl font-mono font-bold text-blue-400">
                {countryInfo.symbol}
              </span>
              <input
                type="number"
                required
                min={minDepositAllowed}
                placeholder={`${minDepositAllowed}`}
                className="w-full bg-[#070B14] border border-slate-800 focus:border-blue-500 rounded-xl py-3.5 sm:py-4 pl-12 pr-4 text-white text-xl sm:text-2xl font-mono font-bold outline-none tabular-nums transition-colors"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-400 block">Payment Receipt Screenshot</label>
            <label className="relative h-48 sm:h-56 bg-[#070B14] border-2 border-dashed border-slate-700 hover:border-blue-500/60 rounded-2xl flex flex-col items-center justify-center overflow-hidden cursor-pointer transition-all group p-4 text-center">
              {preview ? (
                <img src={preview} alt="Receipt preview" className="w-full h-full object-contain p-2" />
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:scale-105 transition-transform">
                    <Upload className="w-6 h-6" />
                  </div>
                  <span className="text-xs text-slate-400 font-medium">Click to upload receipt image</span>
                </div>
              )}
              <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} required />
            </label>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <button
            disabled={loading || !amount || !file}
            className="w-full min-h-[48px] py-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl shadow-lg shadow-blue-600/20 active:scale-[0.99] transition-all disabled:opacity-50"
          >
            {loading ? 'Uploading & Submitting...' : `Submit ${countryInfo.currency} Deposit`}
          </button>
        </form>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 bg-[#0E1525] rounded-2xl border border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <AlertCircle className="w-5 h-5 text-slate-400 shrink-0" />
          <span className="text-xs text-slate-300 font-medium">Need help with your {countryInfo.name} transfer?</span>
        </div>
        <button
          type="button"
          onClick={() => navigate('/chat')}
          className="text-xs text-blue-400 hover:text-blue-300 font-semibold min-h-[36px] flex items-center"
        >
          Open Live Support
        </button>
      </div>
    </div>
  );
};
