/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { Shield, LogOut, ChevronRight, Globe2, MessageSquare, History, Wallet } from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';

export const ProfilePage: React.FC = () => {
  const { userData, countryInfo } = useAuth();
  const navigate = useNavigate();

  if (!userData) {
    return (
      <div className="min-h-screen bg-[#070B14] flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
        <p className="text-xs text-slate-400">Loading profile...</p>
      </div>
    );
  }

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/landing');
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6 sm:gap-8 pb-24 pt-5 sm:pt-6 px-3.5 sm:px-6 text-slate-100 overflow-x-clip">
      <div className="space-y-1.5 min-w-0">
        <p className="text-xs font-medium text-blue-400">Account Overview</p>
        <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight break-words">Profile</h1>
      </div>

      <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-5 sm:p-8 flex flex-col sm:flex-row items-center gap-5 sm:gap-6 min-w-0">
        <div className="relative shrink-0">
          <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-700 flex items-center justify-center text-white text-2xl sm:text-3xl font-bold shadow-xl">
            {userData.username[0].toUpperCase()}
          </div>
          <div className="absolute -bottom-1.5 -right-1.5 bg-emerald-500 p-1.5 rounded-lg border-2 border-[#0E1525]">
            <Shield className="w-3.5 h-3.5 text-white" />
          </div>
        </div>
        <div className="text-center sm:text-left space-y-1 flex-1 min-w-0 w-full">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-white break-words">{userData.username}</h2>
          <p className="text-sm text-slate-400 break-all">{userData.email}</p>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 text-xs text-blue-400 font-medium">
            <span>{countryInfo.flag}</span>
            <span>{countryInfo.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{countryInfo.currency} ({countryInfo.symbol})</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div className="p-4 sm:p-5 bg-[#0E1525] border border-slate-800 rounded-2xl min-w-0">
          <span className="text-xs text-slate-400 block mb-1">Wallet Balance</span>
          <span className="text-lg sm:text-xl font-mono font-bold text-white tabular-nums block break-words">
            {formatCurrency(userData.balance, countryInfo.code)}
          </span>
        </div>
        <div className="p-4 sm:p-5 bg-[#0E1525] border border-slate-800 rounded-2xl min-w-0">
          <span className="text-xs text-slate-400 block mb-1">Referral Code</span>
          <span className="text-lg sm:text-xl font-mono font-bold text-blue-400 select-all block break-all">
            {userData.referralCode}
          </span>
        </div>
      </div>

      <div className="grid gap-3">
        <ProfileItem icon={<Globe2 className="w-5 h-5" />} label="Regional Currency" sub={`${countryInfo.flag} ${countryInfo.name} (${countryInfo.currency})`} />
        <ProfileItem icon={<Wallet className="w-5 h-5" />} label="Deposit & Payment Gateways" sub={`Manage ${countryInfo.name} funding`} onClick={() => navigate('/deposit')} />
        <ProfileItem icon={<History className="w-5 h-5" />} label="Transaction Ledger" sub="View deposits, withdrawals & investments" onClick={() => navigate('/history')} />
        <ProfileItem icon={<MessageSquare className="w-5 h-5" />} label="Live Support" sub="Chat directly with our team" onClick={() => navigate('/chat')} />
        <ProfileItem icon={<LogOut className="w-5 h-5" />} label="Sign Out" sub="Exit your session securely" onClick={handleLogout} isDanger />
      </div>
    </div>
  );
};

const ProfileItem = ({ icon, label, sub, onClick, isDanger }: { icon: React.ReactNode; label: string; sub: string; onClick?: () => void; isDanger?: boolean }) => (
  <button
    onClick={onClick}
    className={cn(
      'flex items-center justify-between gap-3 p-4 sm:p-5 min-h-[56px] w-full bg-[#0E1525] border border-slate-800 rounded-2xl transition-all group text-left min-w-0',
      onClick ? 'cursor-pointer hover:border-slate-700' : 'cursor-default',
      isDanger && 'hover:bg-rose-500/10 hover:border-rose-500/30'
    )}
  >
    <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
      <div
        className={cn(
          'w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0',
          isDanger ? 'bg-rose-500/10 text-rose-400' : 'bg-[#070B14] text-blue-400'
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <span className={cn('text-sm font-semibold block break-words', isDanger ? 'text-rose-400' : 'text-white')}>{label}</span>
        <span className="text-xs text-slate-400 block break-words">{sub}</span>
      </div>
    </div>
    {onClick && <ChevronRight className={cn('w-4 h-4 shrink-0', isDanger ? 'text-rose-400/50' : 'text-slate-500 group-hover:text-white')} />}
  </button>
);
