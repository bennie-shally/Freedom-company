/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ArrowDownRight, ShieldCheck, X } from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import { generateGlobalLiveTx, GlobalLiveTx } from '../lib/countries';

export const LiveActivityPopup: React.FC = () => {
  const [currentActivity, setCurrentActivity] = useState<GlobalLiveTx | null>(null);
  const location = useLocation();

  const isLoginPage = location.pathname === '/login';
  const isAuthUtility = ['/register', '/admin/login', '/chat', '/loan-info'].includes(location.pathname);
  const isLanding = location.pathname === '/landing';
  const isAdminPage = location.pathname.startsWith('/admin');

  // Hide on admin console pages so operators are never distracted
  if (isAdminPage && location.pathname !== '/admin/login') return null;

  // Non-blocking positions carefully placed away from forms, navbars, floating chat, and 3D character head
  const positionClass = isLoginPage
    ? 'top-[64px] right-3 left-auto max-w-[238px] lg:top-auto lg:right-auto lg:bottom-5 lg:left-5 lg:max-w-[300px]'
    : isAuthUtility || isLanding
    ? 'bottom-3 left-3 max-w-[268px] sm:bottom-5 sm:left-5 sm:max-w-[300px]'
    : 'bottom-[74px] left-3 max-w-[calc(100vw-88px)] sm:max-w-[300px] lg:bottom-5 lg:left-5';

  return (
    <LivePopupInner
      positionClass={positionClass}
      isLoginPage={isLoginPage}
      currentActivity={currentActivity}
      setCurrentActivity={setCurrentActivity}
    />
  );
};

const LivePopupInner: React.FC<{
  positionClass: string;
  isLoginPage: boolean;
  currentActivity: GlobalLiveTx | null;
  setCurrentActivity: React.Dispatch<React.SetStateAction<GlobalLiveTx | null>>;
}> = ({ positionClass, isLoginPage, currentActivity, setCurrentActivity }) => {
  useEffect(() => {
    // Wait until fast 2.95s 3D backflip intro settles (~4.4s including initial asset load)
    const initialTimeout = setTimeout(() => {
      setCurrentActivity(generateGlobalLiveTx());
    }, isLoginPage ? 4400 : 4200);

    return () => clearTimeout(initialTimeout);
  }, [setCurrentActivity, isLoginPage]);

  useEffect(() => {
    if (!currentActivity) return;
    const dismissTimeout = setTimeout(() => {
      setCurrentActivity(null);
    }, 4200);
    return () => clearTimeout(dismissTimeout);
  }, [currentActivity, setCurrentActivity]);

  useEffect(() => {
    if (currentActivity) return;
    const randomDelay = Math.floor(Math.random() * (13000 - 8000 + 1) + 8000);
    const nextTimeout = setTimeout(() => {
      setCurrentActivity(generateGlobalLiveTx());
    }, randomDelay);
    return () => clearTimeout(nextTimeout);
  }, [currentActivity, setCurrentActivity]);

  return (
    <div className={`fixed z-30 pointer-events-none select-none ${positionClass}`}>
      <AnimatePresence>
        {currentActivity && (
          <motion.div
            key={currentActivity.id}
            initial={{ opacity: 0, scale: 0.96, y: isLoginPage ? -8 : 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: isLoginPage ? -6 : 6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none bg-[#0f172a]/92 border border-white/15 rounded-2xl px-3 py-2 shadow-xl flex items-center gap-2.5 relative overflow-hidden"
          >
            <div
              className={`flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center ${
                currentActivity.action === 'Deposit'
                  ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                  : currentActivity.action === 'Investment'
                  ? 'bg-blue-500/15 border border-blue-500/30 text-blue-400'
                  : 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
              }`}
            >
              {currentActivity.action === 'Deposit' && <ArrowUpRight className="w-4 h-4" />}
              {currentActivity.action === 'Investment' && <ShieldCheck className="w-4 h-4" />}
              {currentActivity.action === 'Withdrawal' && <ArrowDownRight className="w-4 h-4" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5 mb-0.5">
                <span className="text-[11px] font-bold text-white truncate flex items-center gap-1">
                  <span>{currentActivity.countryFlag}</span>
                  <span className="truncate">{currentActivity.name}</span>
                </span>
                <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                  {currentActivity.city}
                </span>
              </div>

              <p className="text-[11px] text-slate-300 leading-tight truncate">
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

            <button
              type="button"
              onClick={() => setCurrentActivity(null)}
              aria-label="Dismiss notification"
              className="pointer-events-auto shrink-0 w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
