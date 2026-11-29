/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ArrowDownRight, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import { generateGlobalLiveTx, GlobalLiveTx } from '../lib/countries';

export const LiveActivityPopup: React.FC = () => {
  const [currentActivity, setCurrentActivity] = useState<GlobalLiveTx | null>(null);
  const location = useLocation();

  const isLoginPage = location.pathname === '/login';
  const hideNav = ['/login', '/register', '/admin/login', '/landing', '/chat', '/loan-info'].includes(location.pathname);
  const isAdminPage = location.pathname.startsWith('/admin');

  // Hide on admin pages so it never distracts operators
  if (isAdminPage) return null;

  const positionClass = isLoginPage
    ? 'left-3 right-3 top-[60px] sm:w-80 sm:left-6 sm:right-auto lg:top-auto lg:bottom-6'
    : hideNav
    ? 'left-3 right-3 sm:right-auto sm:left-6 bottom-4 sm:bottom-6 sm:w-80'
    : 'left-3 right-[76px] sm:right-auto sm:left-6 bottom-20 lg:bottom-6 sm:w-80';

  return <LivePopupInner positionClass={positionClass} isLoginPage={isLoginPage} currentActivity={currentActivity} setCurrentActivity={setCurrentActivity} />;
};

const LivePopupInner: React.FC<{
  positionClass: string;
  isLoginPage: boolean;
  currentActivity: GlobalLiveTx | null;
  setCurrentActivity: React.Dispatch<React.SetStateAction<GlobalLiveTx | null>>;
}> = ({ positionClass, isLoginPage, currentActivity, setCurrentActivity }) => {
  useEffect(() => {
    const initialTimeout = setTimeout(() => {
      setCurrentActivity(generateGlobalLiveTx());
    }, isLoginPage ? 8500 : 4500);

    return () => clearTimeout(initialTimeout);
  }, [setCurrentActivity, isLoginPage]);

  useEffect(() => {
    if (!currentActivity) return;
    const dismissTimeout = setTimeout(() => {
      setCurrentActivity(null);
    }, 5500);
    return () => clearTimeout(dismissTimeout);
  }, [currentActivity, setCurrentActivity]);

  useEffect(() => {
    if (currentActivity) return;
    const randomDelay = Math.floor(Math.random() * (11000 - 6000 + 1) + 6000);
    const nextTimeout = setTimeout(() => {
      setCurrentActivity(generateGlobalLiveTx());
    }, randomDelay);
    return () => clearTimeout(nextTimeout);
  }, [currentActivity, setCurrentActivity]);

  return (
    <div className={`fixed z-50 pointer-events-none ${positionClass}`}>
      <AnimatePresence>
        {currentActivity && (
          <motion.div
            key={currentActivity.id}
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto bg-[#0E1525]/95 border border-slate-700/70 rounded-2xl p-3.5 shadow-2xl flex items-center gap-3 relative overflow-hidden"
          >
            <div
              className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${
                currentActivity.action === 'Deposit'
                  ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                  : currentActivity.action === 'Investment'
                  ? 'bg-blue-500/15 border border-blue-500/30 text-blue-400'
                  : 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
              }`}
            >
              {currentActivity.action === 'Deposit' && <ArrowUpRight className="w-5 h-5" />}
              {currentActivity.action === 'Investment' && <ShieldCheck className="w-5 h-5" />}
              {currentActivity.action === 'Withdrawal' && <ArrowDownRight className="w-5 h-5" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                  <span>{currentActivity.countryFlag}</span>
                  <span>{currentActivity.name}</span>
                </span>
                <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                  {currentActivity.city}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-snug">
                {currentActivity.action === 'Deposit' && (
                  <>
                    Deposited{' '}
                    <span className="text-emerald-400 font-mono font-semibold tabular-nums">
                      {formatCurrency(currentActivity.amount, currentActivity.countryCode)}
                    </span>{' '}
                    <span className="text-slate-400">via {currentActivity.channel}</span>
                  </>
                )}
                {currentActivity.action === 'Withdrawal' && (
                  <>
                    Paid out{' '}
                    <span className="text-amber-400 font-mono font-semibold tabular-nums">
                      {formatCurrency(currentActivity.amount, currentActivity.countryCode)}
                    </span>{' '}
                    <span className="text-slate-400">to {currentActivity.channel}</span>
                  </>
                )}
                {currentActivity.action === 'Investment' && (
                  <>
                    Started{' '}
                    <span className="text-blue-400 font-mono font-semibold tabular-nums">
                      {formatCurrency(currentActivity.amount, currentActivity.countryCode)}
                    </span>{' '}
                    <span className="text-slate-200 font-medium">{currentActivity.planName}</span>
                  </>
                )}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
