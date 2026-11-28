/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Menu, X, LogOut, Wallet, UserCircle, MessageSquare, TrendingUp, ReceiptText, Zap, Banknote, History, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { formatCurrency, cn } from '../lib/utils';

export const TopNav: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { userData, countryInfo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await signOut(auth);
    setIsOpen(false);
    navigate('/landing');
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 sm:h-20 bg-[#070B14]/85 border-b border-slate-800/80 backdrop-blur-xl px-3 sm:px-8">
      <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-2 sm:gap-4">
        <Link to="/dashboard" className="flex items-center gap-2 sm:gap-3 min-w-0 active:scale-95 transition-transform">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-extrabold text-white shadow-lg shadow-blue-600/25 text-base sm:text-lg border border-white/15 shrink-0">
            F
          </div>
          <span className="font-display font-bold tracking-tight text-white text-[15px] sm:text-lg truncate">
            Freedom Company
          </span>
        </Link>

        {/* Desktop quick links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-400">
          <Link to="/dashboard" className={cn("hover:text-white transition-colors whitespace-nowrap shrink-0", location.pathname === '/dashboard' && "text-white font-semibold")}>Dashboard</Link>
          <Link to="/plans" className={cn("hover:text-white transition-colors whitespace-nowrap shrink-0", location.pathname === '/plans' && "text-white font-semibold")}>Plans</Link>
          <Link to="/deposit" className={cn("hover:text-white transition-colors whitespace-nowrap shrink-0", location.pathname === '/deposit' && "text-white font-semibold")}>Deposit</Link>
          <Link to="/loans" className={cn("hover:text-white transition-colors whitespace-nowrap shrink-0", location.pathname === '/loans' && "text-white font-semibold")}>Loans</Link>
          <Link to="/history" className={cn("hover:text-white transition-colors whitespace-nowrap shrink-0", location.pathname === '/history' && "text-white font-semibold")}>History</Link>
        </nav>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {userData && (
            <div className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-slate-900/90 border border-slate-800 max-w-[140px] sm:max-w-none">
              <span className="text-sm sm:text-base leading-none shrink-0" aria-hidden="true">{countryInfo.flag}</span>
              <div className="flex flex-col items-end min-w-0">
                <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium leading-none mb-0.5 truncate max-w-full">
                  {countryInfo.currency} Balance
                </span>
                <span className="text-xs sm:text-sm font-mono font-bold text-white tabular-nums leading-none truncate max-w-full">
                  {formatCurrency(userData.balance, countryInfo.code)}
                </span>
              </div>
            </div>
          )}
          <button
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Toggle Menu"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 rounded-xl border border-slate-800 text-slate-200 active:scale-95 transition-all shrink-0"
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed right-0 top-0 bottom-0 w-[78%] max-w-[300px] bg-[#0B1120] border-l border-slate-800 z-50 p-6 flex flex-col gap-5 shadow-2xl"
            >
              <div className="flex justify-between items-center text-white pt-2 px-1 shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">{countryInfo.flag}</span>
                  <div className="flex flex-col">
                    <span className="font-semibold text-sm text-white leading-tight">{userData?.username || 'Account'}</span>
                    <span className="text-xs text-slate-400">{countryInfo.name} · {countryInfo.currency}</span>
                  </div>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  aria-label="Close Menu"
                  className="p-2 bg-slate-800/80 rounded-xl border border-slate-700 active:scale-90 transition-all text-slate-300 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-col gap-1.5 mt-2 overflow-y-auto flex-1 pr-1 no-scrollbar">
                <MenuLink to="/dashboard" active={location.pathname === '/dashboard'} icon={<TrendingUp className="h-4 w-4" />} label="Dashboard" onClick={() => setIsOpen(false)} />
                <MenuLink to="/deposit" active={location.pathname === '/deposit'} icon={<Wallet className="h-4 w-4" />} label="Deposit Funds" onClick={() => setIsOpen(false)} />
                <MenuLink to="/withdraw" active={location.pathname === '/withdraw'} icon={<ReceiptText className="h-4 w-4" />} label="Withdraw" onClick={() => setIsOpen(false)} />
                <MenuLink to="/plans" active={location.pathname === '/plans'} icon={<Zap className="h-4 w-4" />} label="Investment Plans" onClick={() => setIsOpen(false)} />
                <MenuLink to="/loans" active={location.pathname === '/loans'} icon={<Banknote className="h-4 w-4" />} label="Capital Loans" onClick={() => setIsOpen(false)} />
                <MenuLink to="/referral" active={location.pathname === '/referral'} icon={<Users className="h-4 w-4" />} label="Referrals" onClick={() => setIsOpen(false)} />
                <MenuLink to="/history" active={location.pathname === '/history'} icon={<History className="h-4 w-4" />} label="Transaction History" onClick={() => setIsOpen(false)} />
                <MenuLink to="/profile" active={location.pathname === '/profile'} icon={<UserCircle className="h-4 w-4" />} label="Profile" onClick={() => setIsOpen(false)} />
                <MenuLink to="/chat" active={location.pathname === '/chat'} icon={<MessageSquare className="h-4 w-4" />} label="Live Support" onClick={() => setIsOpen(false)} />
              </div>

              <div className="mt-auto pb-4 pt-4 border-t border-slate-800 shrink-0">
                <button
                  onClick={handleLogout}
                  className="flex items-center justify-center gap-2.5 text-rose-400 font-semibold text-sm w-full py-3 px-4 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-xl transition-all"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
};

const MenuLink: React.FC<{ to: string; active?: boolean; icon: React.ReactNode; label: string; onClick: () => void }> = ({ to, active, icon, label, onClick }) => (
  <Link
    to={to}
    onClick={onClick}
    className={cn(
      "flex items-center gap-3.5 p-3 rounded-xl transition-all border group",
      active
        ? "bg-blue-600/15 border-blue-500/40 text-white"
        : "bg-transparent border-transparent text-slate-400 hover:text-white hover:bg-slate-800/60"
    )}
  >
    <div className={cn(
      "p-2 rounded-lg transition-all",
      active ? "bg-blue-600 text-white" : "bg-slate-800 text-blue-400 group-hover:text-blue-300"
    )}>
      {icon}
    </div>
    <span className="font-medium text-sm">{label}</span>
  </Link>
);
