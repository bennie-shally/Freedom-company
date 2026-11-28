/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Users, Copy, Share2, Gift, Check } from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import { getCountryConfig } from '../lib/countries';
import { SystemSettings } from '../types';

export const ReferralPage: React.FC = () => {
  const { userData, userCountry, countryInfo } = useAuth();
  const [referrals, setReferrals] = useState<any[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [copied, setCopied] = useState(false);

  const referralLink = `${window.location.origin}/register?ref=${userData?.referralCode}&country=${userCountry}`;

  useEffect(() => {
    if (!userData) return;

    getDoc(doc(db, 'settings', 'global'))
      .then((snap) => {
        if (snap.exists()) setSettings(snap.data() as SystemSettings);
      })
      .catch((err) => handleFirestoreError(err, OperationType.GET, 'settings/global'));

    const q = query(collection(db, 'users'), where('referredByUid', '==', userData.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setReferrals(snapshot.docs.map((docSnap) => docSnap.data()));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users/referrals')
    );

    return () => unsubscribe();
  }, [userData]);

  const handleCopy = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!userData) return null;

  const countryConfig = getCountryConfig(userCountry, settings);
  const displayBonus = countryConfig.referralBonus ?? settings?.referralBonus ?? countryInfo.defaultReferralBonus;

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-6 sm:gap-8 pb-24 pt-5 sm:pt-6 px-3.5 sm:px-6 text-white overflow-x-clip">
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-400">
          <span>{countryInfo.flag}</span>
          <span>Partner Program</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{countryInfo.currency}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight break-words">Invite & Earn</h1>
        <p className="text-sm text-slate-400">
          Share your invitation link and earn a reward for every new member who joins.
        </p>
      </div>

      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-900 p-5 sm:p-7 shadow-2xl border border-blue-400/20">
        <div className="absolute -top-10 -right-10 opacity-15 pointer-events-none">
          <Users className="w-44 h-44 text-white" />
        </div>
        <div className="relative z-10 flex flex-col gap-4 sm:gap-5 min-w-0">
          <div>
            <span className="text-xs font-medium text-blue-100/80 block mb-1">Active Referrals</span>
            <h2 className="text-4xl sm:text-5xl font-mono font-bold text-white tabular-nums break-words">{referrals.length}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 px-3.5 sm:px-4 py-2 bg-white/10 backdrop-blur-md rounded-xl border border-white/15 self-start max-w-full text-xs font-semibold text-white">
            <Gift className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="break-words">Bonus: {formatCurrency(displayBonus, countryInfo.code)} per referral</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-[#0E1525] border border-slate-800 p-4 sm:p-5 rounded-2xl space-y-2 min-w-0">
          <span className="text-xs font-medium text-slate-400 block">Your Referral Code</span>
          <div className="flex items-center justify-between gap-3 min-w-0">
            <span className="text-xl sm:text-2xl font-mono font-bold tracking-wider text-white break-all min-w-0">
              {userData.referralCode}
            </span>
            <button
              onClick={handleCopy}
              className="min-w-[44px] min-h-[44px] p-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors flex items-center justify-center shrink-0"
              aria-label="Copy referral code"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="bg-[#0E1525] border border-slate-800 p-4 sm:p-5 rounded-2xl space-y-2 min-w-0">
          <span className="text-xs font-medium text-slate-400 block">Direct Invite Link</span>
          <div className="flex items-center justify-between gap-3 min-w-0">
            <p className="text-xs text-blue-400 font-mono truncate flex-1 min-w-0">{referralLink}</p>
            <button
              onClick={handleCopy}
              className="min-w-[44px] min-h-[44px] p-2.5 bg-slate-800 hover:bg-slate-700 text-blue-400 rounded-xl transition-colors flex items-center justify-center shrink-0"
              aria-label="Share referral link"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <section className="space-y-3 min-w-0">
        <h3 className="text-sm font-semibold text-slate-300">Referred Members</h3>
        {referrals.length === 0 ? (
          <div className="bg-[#0E1525] border border-dashed border-slate-700 rounded-2xl p-8 sm:p-10 text-center text-slate-400 text-xs">
            No referrals yet. Share your link to start earning bonuses.
          </div>
        ) : (
          <div className="grid gap-2.5">
            {referrals.map((ref, idx) => (
              <div key={idx} className="bg-[#0E1525] border border-slate-800 p-3.5 sm:p-4 rounded-xl flex items-center justify-between gap-3 min-w-0">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-lg bg-blue-500/15 flex items-center justify-center text-xs font-bold text-blue-400 shrink-0">
                    {ref.username[0].toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{ref.username}</p>
                    <p className="text-xs text-slate-400">Active Member</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-emerald-400 shrink-0">Verified</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
