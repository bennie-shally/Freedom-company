/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  addDoc,
  query,
  onSnapshot,
  doc,
  updateDoc,
  increment,
  getDoc,
  getDocs,
  setDoc,
  orderBy,
  writeBatch,
  where,
  serverTimestamp,
  deleteDoc,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../hooks/useNotifications';
import { formatCurrency, cn } from '../lib/utils';
import {
  COUNTRIES,
  COUNTRY_LIST,
  getCountryConfig,
  getCountryInfo,
} from '../lib/countries';
import {
  BarChart3,
  Users,
  Wallet,
  ReceiptText,
  Settings,
  MessageSquare,
  Check,
  X,
  Eye,
  ArrowUpRight,
  ArrowDownLeft,
  Save,
  Plus,
  Trash2,
  Menu as Hamburger,
  User as UserIcon,
  Shield as AdminShield,
  ArrowLeft,
  Bell,
  Globe,
  CreditCard,
  Edit3,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Search,
  Minus,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import {
  CountryAdminConfig,
  CountryCode,
  CountryPaymentMethod,
  LoanApplication,
  SystemSettings,
} from '../types';

type AdminTab =
  | 'overview'
  | 'users'
  | 'plans'
  | 'deposits'
  | 'withdrawals'
  | 'settings'
  | 'chats'
  | 'loans'
  | 'maintenance';

export const AdminDashboard: React.FC = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { notificationPermission, requestPermission, showTestNotification } = useNotifications();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [verifyingSession, setVerifyingSession] = useState(true);

  // Global Chat Listener for Notifications
  useEffect(() => {
    if (!authenticated || !user) return;

    const q = query(collection(db, 'chats'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'modified') {
            const chatData = change.doc.data();
            let lastMessageAt: Date;

            if (chatData.lastMessageAt?.toDate) {
              lastMessageAt = chatData.lastMessageAt.toDate();
            } else if (chatData.lastMessageAt instanceof Date) {
              lastMessageAt = chatData.lastMessageAt;
            } else if (typeof chatData.lastMessageAt === 'string') {
              lastMessageAt = new Date(chatData.lastMessageAt);
            } else {
              return;
            }

            const now = new Date().getTime();
            const msgTime = lastMessageAt.getTime();
            const isRecent = now - msgTime < 15000;

            if (isRecent && chatData.lastMessageSenderId !== 'admin') {
              const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
              audio.play().catch(() => {});

              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                if ('serviceWorker' in navigator) {
                  navigator.serviceWorker.ready.then((registration) => {
                    registration.showNotification(`New Message from ${chatData.username || 'User'}`, {
                      body: chatData.lastMessage,
                      icon: '/logo.png',
                      tag: change.doc.id,
                      renotify: true,
                      data: { url: window.location.origin + '/admin' },
                    } as any);
                  });
                } else {
                  const notification = new Notification(`New Message from ${chatData.username || 'User'}`, {
                    body: chatData.lastMessage,
                    icon: '/logo.png',
                    tag: change.doc.id,
                    renotify: true,
                  } as any);
                  notification.onclick = () => {
                    window.focus();
                    notification.close();
                  };
                }
              }
            }
          }
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats_notifications')
    );

    return () => unsubscribe();
  }, [authenticated, user]);

  // Server-verified admin session check
  useEffect(() => {
    if (loading) return;

    const activeUser = user ?? auth.currentUser;
    if (!activeUser) {
      setAuthenticated(false);
      setVerifyingSession(false);
      navigate('/admin/login', { replace: true });
      return;
    }

    let cancelled = false;
    setVerifyingSession(true);

    (async () => {
      try {
        const idToken = await activeUser.getIdToken();
        const res = await fetch('/api/admin/verify-session', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (cancelled) return;

        if (res.ok) {
          const data = await res.json();
          if (data?.isAdmin) {
            setAuthenticated(true);
            setVerifyingSession(false);
            return;
          }
        }
        setAuthenticated(false);
        setVerifyingSession(false);
        navigate('/admin/login', { replace: true });
      } catch {
        if (!cancelled) {
          setAuthenticated(false);
          setVerifyingSession(false);
          navigate('/admin/login', { replace: true });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, loading, navigate]);

  if (loading || verifyingSession) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center font-display font-bold tracking-widest text-blue-400 text-sm">
        Verifying Admin Access...
      </div>
    );
  }

  const activeUser = user ?? auth.currentUser;
  if (!activeUser) {
    return (
      <div className="min-h-screen bg-[#070B14] flex flex-col items-center justify-center p-6 text-center gap-6">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-400 border border-rose-500/20">
          <AdminShield className="w-8 h-8" />
        </div>
        <div className="space-y-2 max-w-md">
          <h1 className="text-2xl font-display font-bold text-white">Identity Required</h1>
          <p className="text-slate-400 text-sm">
            To access administrative functions, please verify your administrator credentials.
          </p>
        </div>
        <button
          onClick={() => navigate('/admin/login')}
          className="px-8 py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl transition-all"
        >
          Go to Admin Login
        </button>
      </div>
    );
  }

  if (!authenticated) return null;

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'users', label: 'Users', icon: <Users className="w-4 h-4" /> },
    { id: 'plans', label: 'Invest Plans', icon: <ReceiptText className="w-4 h-4" /> },
    { id: 'deposits', label: 'Deposits', icon: <ArrowDownLeft className="w-4 h-4" /> },
    { id: 'withdrawals', label: 'Withdrawals', icon: <ArrowUpRight className="w-4 h-4" /> },
    { id: 'loans', label: 'Loans', icon: <Wallet className="w-4 h-4" /> },
    { id: 'chats', label: 'Live Chats', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'settings', label: 'Region & Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'maintenance', label: 'Maintenance', icon: <Trash2 className="w-4 h-4" /> },
  ];

  const handleExit = async () => {
    sessionStorage.removeItem('isAdminAuthenticated');
    await auth.signOut();
    navigate('/landing');
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-white flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#0E1525] border-r border-slate-800/80 p-5 gap-6 sticky top-0 h-screen">
        <Logo />

        {notificationPermission !== 'granted' ? (
          <button
            onClick={requestPermission}
            className="flex items-center justify-center gap-2.5 px-4 py-3 bg-amber-500/15 text-amber-300 border border-amber-500/30 rounded-xl font-semibold text-xs hover:bg-amber-500/25 transition-all"
          >
            <Bell className="w-4 h-4" /> Enable Notifications
          </button>
        ) : (
          <button
            onClick={showTestNotification}
            className="flex items-center justify-center gap-2.5 px-4 py-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl font-semibold text-xs hover:bg-emerald-500/20 transition-all"
          >
            <Bell className="w-4 h-4" /> Test Notification
          </button>
        )}

        <nav className="flex flex-col gap-1.5 flex-1 overflow-y-auto scrollbar-hide">
          {navItems.map((item) => (
            <SidebarLink
              key={item.id}
              active={activeTab === item.id}
              icon={item.icon}
              label={item.label}
              onClick={() => setActiveTab(item.id)}
            />
          ))}
        </nav>

        <div className="pt-4 border-t border-slate-800">
          <button
            onClick={handleExit}
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-rose-400 hover:bg-rose-500/10 transition-all font-semibold text-sm w-full"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Secure Exit</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-[#0E1525]/95 backdrop-blur-md border-b border-slate-800 z-40 flex items-center justify-between px-3.5 sm:px-6 min-w-0">
        <Logo />
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="min-w-[44px] min-h-[44px] p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center shrink-0"
          aria-label="Open admin menu"
        >
          <Hamburger className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 lg:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              className="fixed top-0 left-0 bottom-0 w-72 max-w-[85vw] bg-[#0E1525] border-r border-slate-800 z-[60] p-5 sm:p-6 flex flex-col gap-5 shadow-2xl lg:hidden"
            >
              <div className="flex justify-between items-center shrink-0">
                <Logo />
                <button
                  onClick={() => setIsSidebarOpen(false)}
                  className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-slate-900 text-slate-400 hover:text-white flex items-center justify-center"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex flex-col gap-1.5 overflow-y-auto flex-1 pr-1 scrollbar-hide">
                {navItems.map((item) => (
                  <SidebarLink
                    key={item.id}
                    active={activeTab === item.id}
                    icon={item.icon}
                    label={item.label}
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsSidebarOpen(false);
                    }}
                  />
                ))}

                <div className="mt-4 shrink-0">
                  {notificationPermission !== 'granted' ? (
                    <button
                      onClick={requestPermission}
                      className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-3 bg-amber-500/15 text-amber-300 border border-amber-500/30 rounded-xl font-semibold text-xs"
                    >
                      <Bell className="w-4 h-4" /> Enable Notification
                    </button>
                  ) : (
                    <button
                      onClick={showTestNotification}
                      className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl font-semibold text-xs"
                    >
                      <Bell className="w-4 h-4" /> Test Ping
                    </button>
                  )}
                </div>
              </nav>

              <div className="pt-4 border-t border-slate-800 shrink-0">
                <button
                  onClick={handleExit}
                  className="flex items-center gap-3 px-4 py-3 min-h-[44px] rounded-xl text-rose-400 bg-rose-500/5 hover:bg-rose-500/10 transition-all font-semibold text-sm w-full"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Secure Exit</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-3.5 sm:p-8 lg:p-10 pt-20 sm:pt-24 lg:pt-10 overflow-y-auto overflow-x-hidden max-w-7xl mx-auto w-full">
        {activeTab === 'overview' && <AdminOverview />}
        {activeTab === 'users' && <AdminUsers />}
        {activeTab === 'plans' && <AdminPlans />}
        {activeTab === 'deposits' && <AdminDeposits />}
        {activeTab === 'withdrawals' && <AdminWithdrawals />}
        {activeTab === 'loans' && <AdminLoans />}
        {activeTab === 'settings' && <AdminSettings />}
        {activeTab === 'chats' && <AdminChats />}
        {activeTab === 'maintenance' && <AdminMaintenance />}
      </main>
    </div>
  );
};

const Logo = () => (
  <div className="flex items-center gap-3">
    <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white font-display font-bold shadow-lg shadow-blue-600/25">
      F
    </div>
    <div className="flex flex-col">
      <span className="font-display font-bold tracking-tight text-base text-white">FREEDOM</span>
      <span className="text-[11px] font-medium text-slate-400">Admin Console</span>
    </div>
  </div>
);

const SidebarLink: React.FC<{
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}> = ({
  active,
  icon,
  label,
  onClick,
}) => (
  <button
    onClick={onClick}
    className={cn(
      'flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-150 group w-full text-left',
      active
        ? 'bg-blue-600 text-white font-semibold shadow-lg shadow-blue-600/20'
        : 'text-slate-400 hover:text-white hover:bg-slate-800/60 font-medium'
    )}
  >
    <div className={cn('transition-colors', active ? 'text-white' : 'text-slate-500 group-hover:text-white')}>
      {icon}
    </div>
    <span className="text-sm">{label}</span>
  </button>
);

// --- Overview ---

const AdminOverview = () => {
  const [stats, setStats] = useState({ users: 0, pendingDep: 0, pendingWit: 0, pendingLoans: 0 });
  const [countryCounts, setCountryCounts] = useState<Partial<Record<CountryCode, number>>>({});

  useEffect(() => {
    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (s) => {
        const counts: Partial<Record<CountryCode, number>> = {};
        s.docs.forEach((d) => {
          const code = (d.data().country || 'PH') as CountryCode;
          counts[code] = (counts[code] || 0) + 1;
        });
        setCountryCounts(counts);
        setStats((prev) => ({ ...prev, users: s.size }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );
    const unsubDep = onSnapshot(
      query(collection(db, 'deposits'), where('status', '==', 'pending')),
      (s) => setStats((prev) => ({ ...prev, pendingDep: s.size })),
      (err) => handleFirestoreError(err, OperationType.LIST, 'deposits')
    );
    const unsubWit = onSnapshot(
      query(collection(db, 'withdrawals'), where('status', '==', 'pending')),
      (s) => setStats((prev) => ({ ...prev, pendingWit: s.size })),
      (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawals')
    );
    const unsubLoans = onSnapshot(
      query(collection(db, 'loanApplications'), where('status', 'in', ['pending', 'processing'])),
      (s) => setStats((prev) => ({ ...prev, pendingLoans: s.size })),
      (err) => handleFirestoreError(err, OperationType.LIST, 'loanApplications')
    );

    return () => {
      unsubUsers();
      unsubDep();
      unsubWit();
      unsubLoans();
    };
  }, []);

  return (
    <div className="flex flex-col gap-6 sm:gap-8 min-w-0">
      <div className="space-y-1 min-w-0">
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white break-words">System Overview</h2>
        <p className="text-slate-400 text-sm">Real-time multi-country operations across all regional desks.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatsCard label="Registered Accounts" value={stats.users.toString()} icon={<Users className="w-5 h-5" />} color="text-blue-400" />
        <StatsCard label="Pending Deposits" value={stats.pendingDep.toString()} icon={<ArrowDownLeft className="w-5 h-5" />} color="text-emerald-400" />
        <StatsCard label="Pending Withdrawals" value={stats.pendingWit.toString()} icon={<ArrowUpRight className="w-5 h-5" />} color="text-amber-400" />
        <StatsCard label="Active Loan Reviews" value={stats.pendingLoans.toString()} icon={<Wallet className="w-5 h-5" />} color="text-violet-400" />
      </div>

      {/* Regional Distribution */}
      <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe className="w-5 h-5 text-blue-400 shrink-0" />
            <h3 className="text-base font-display font-bold text-white break-words">Regional Account Breakdown</h3>
          </div>
          <span className="text-xs text-slate-400 shrink-0">{COUNTRY_LIST.length} Supported Regions</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {COUNTRY_LIST.map((c) => (
            <div key={c.code} className="bg-[#070B14] border border-slate-800 rounded-xl p-3.5 sm:p-4 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="text-xl shrink-0">{c.flag}</span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{c.shortName}</p>
                  <p className="text-[11px] font-mono text-slate-400">{c.currency}</p>
                </div>
              </div>
              <span className="text-lg font-mono font-bold text-blue-400 tabular-nums shrink-0">
                {countryCounts[c.code] || 0}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-5 sm:p-8 flex flex-col sm:flex-row items-center gap-5 sm:gap-6 min-w-0">
        <div className="w-16 h-16 rounded-2xl bg-blue-600/15 flex items-center justify-center text-blue-400 border border-blue-500/20 shrink-0">
          <AdminShield className="w-8 h-8" />
        </div>
        <div className="space-y-1 text-center sm:text-left min-w-0">
          <h3 className="text-lg sm:text-xl font-display font-bold text-white break-words">Multi-Currency Operations Active</h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            Use the <span className="text-white font-medium">Invest Plans</span> and <span className="text-white font-medium">Region & Settings</span> tabs to manage country-specific plans, deposit payment methods, withdrawal limits, and loan ranges.
          </p>
        </div>
      </div>
    </div>
  );
};

const StatsCard = ({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}) => (
  <div className="bg-[#0E1525] border border-slate-800 p-5 sm:p-6 rounded-2xl flex flex-col gap-4 min-w-0">
    <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center bg-slate-900 border border-slate-800 shrink-0', color)}>
      {icon}
    </div>
    <div className="flex flex-col min-w-0">
      <span className="text-xs font-medium text-slate-400 mb-1 break-words">{label}</span>
      <span className="text-2xl sm:text-3xl font-mono font-bold tracking-tight text-white tabular-nums break-words">{value}</span>
    </div>
  </div>
);

// --- Investment Plans (Multi-Country) ---

const AdminPlans = () => {
  const [plans, setPlans] = useState<any[]>([]);
  const [countryFilter, setCountryFilter] = useState<'ALL_TABS' | CountryCode | 'ALL'>('ALL_TABS');
  const [isAdding, setIsAdding] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [seedingCountry, setSeedingCountry] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [formData, setFormData] = useState<{
    name: string;
    country: CountryCode | 'ALL';
    minAmount: number;
    maxAmount: number;
    profitAmount: number;
    durationHours: number;
    description: string;
  }>({
    name: '',
    country: 'US',
    minAmount: 50,
    maxAmount: 5000,
    profitAmount: 25,
    durationHours: 8,
    description: '',
  });

  useEffect(() => {
    const q = query(collection(db, 'investment_plans'));
    return onSnapshot(
      q,
      (s) => {
        const fetched = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        const sorted = [...fetched].sort((a: any, b: any) => {
          const timeA = a.createdAt ? (a.createdAt.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime()) : 0;
          const timeB = b.createdAt ? (b.createdAt.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt).getTime()) : 0;
          if (timeA !== timeB) {
            return timeA - timeB;
          }
          return (a.minAmount || 0) - (b.minAmount || 0);
        });
        setPlans(sorted);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'investment_plans')
    );
  }, []);

  const filteredPlans = plans.filter((p) => {
    if (countryFilter === 'ALL_TABS') return true;
    if (countryFilter === 'ALL') return p.country === 'ALL';
    if (countryFilter === 'PH') return p.country === 'PH' || !p.country;
    return p.country === countryFilter;
  });

  const openNewPlanModal = () => {
    const defaultCountry: CountryCode | 'ALL' =
      countryFilter === 'ALL_TABS' ? 'US' : countryFilter;
    const defaultMin = defaultCountry === 'ALL' ? 50 : COUNTRIES[defaultCountry].defaultMinDeposit;
    setEditingPlan(null);
    setFeedback(null);
    setFormData({
      name: '',
      country: defaultCountry,
      minAmount: defaultMin,
      maxAmount: defaultMin * 10,
      profitAmount: Math.round(defaultMin * 0.5),
      durationHours: 8,
      description: '',
    });
    setIsAdding(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedName = formData.name.trim();
    if (!trimmedName || trimmedName.length > 100) {
      setFeedback({ type: 'error', msg: 'Plan name must be between 1 and 100 characters.' });
      return;
    }
    if (Number(formData.minAmount) < 0 || Number(formData.maxAmount) < Number(formData.minAmount)) {
      setFeedback({ type: 'error', msg: 'Max amount must be greater than or equal to Min amount.' });
      return;
    }
    if (Number(formData.durationHours) <= 0) {
      setFeedback({ type: 'error', msg: 'Duration hours must be greater than 0.' });
      return;
    }

    setSaving(true);
    try {
      const currency = formData.country === 'ALL' ? 'MULTI' : COUNTRIES[formData.country].currency;
      const dataToSave = {
        name: trimmedName,
        country: formData.country,
        currency,
        minAmount: Number(formData.minAmount),
        maxAmount: Number(formData.maxAmount),
        profitAmount: Number(formData.profitAmount),
        durationHours: Number(formData.durationHours),
        description: formData.description.trim(),
        profitPercent: 0,
        returnPercent: 0,
      };

      if (editingPlan) {
        await updateDoc(doc(db, 'investment_plans', editingPlan.id), dataToSave);
        setFeedback({ type: 'success', msg: `Updated plan "${trimmedName}".` });
      } else {
        await addDoc(collection(db, 'investment_plans'), {
          ...dataToSave,
          createdAt: serverTimestamp(),
        });
        setFeedback({ type: 'success', msg: `Created plan "${trimmedName}".` });
      }

      setIsAdding(false);
      setEditingPlan(null);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'investment_plans');
      setFeedback({ type: 'error', msg: err.message || 'Failed to save investment plan.' });
    } finally {
      setSaving(false);
    }
  };

  const confirmDeletePlan = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'investment_plans', deleteTarget.id));
      setFeedback({ type: 'success', msg: `Deleted plan "${deleteTarget.name}".` });
      setDeleteTarget(null);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.DELETE, `investment_plans/${deleteTarget.id}`);
      setFeedback({ type: 'error', msg: err.message || 'Failed to delete plan.' });
      setDeleteTarget(null);
    }
  };

  const seedStarterPlans = async (countryCode: CountryCode) => {
    setSeedingCountry(true);
    setFeedback(null);
    try {
      const info = COUNTRIES[countryCode];
      const batch = writeBatch(db);
      info.starterPlans.forEach((starter) => {
        const ref = doc(collection(db, 'investment_plans'));
        batch.set(ref, {
          name: starter.name,
          country: countryCode,
          currency: info.currency,
          minAmount: starter.minAmount,
          maxAmount: starter.maxAmount,
          profitAmount: starter.profitAmount,
          durationHours: starter.durationHours,
          description: `${info.name} ${info.currency} investment tier`,
          profitPercent: 0,
          returnPercent: 0,
          createdAt: serverTimestamp(),
        });
      });
      await batch.commit();
      setFeedback({ type: 'success', msg: `Added ${info.starterPlans.length} starter plans for ${info.name}.` });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'investment_plans/seed');
      setFeedback({ type: 'error', msg: err.message || 'Failed to add starter plans.' });
    } finally {
      setSeedingCountry(false);
    }
  };

  const activeFormCurrencyLabel =
    formData.country === 'ALL'
      ? 'Universal (All Currencies)'
      : `${COUNTRIES[formData.country].currency} (${COUNTRIES[formData.country].symbol})`;

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-white break-words">Investment Plans</h2>
          <p className="text-sm text-slate-400">Create and manage investment tiers per country or globally.</p>
        </div>
        <button
          onClick={openNewPlanModal}
          className="px-5 py-3 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-xl flex items-center gap-2 self-start sm:self-auto shadow-lg shadow-blue-600/20 shrink-0"
        >
          <Plus className="w-4 h-4" /> Add New Plan
        </button>
      </div>

      {/* Country Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setCountryFilter('ALL_TABS')}
          className={cn(
            'px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold border transition-all',
            countryFilter === 'ALL_TABS'
              ? 'bg-blue-600 border-blue-500 text-white'
              : 'bg-[#0E1525] border-slate-800 text-slate-400 hover:text-white'
          )}
        >
          All ({plans.length})
        </button>
        <button
          onClick={() => setCountryFilter('ALL')}
          className={cn(
            'px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold border transition-all',
            countryFilter === 'ALL'
              ? 'bg-blue-600 border-blue-500 text-white'
              : 'bg-[#0E1525] border-slate-800 text-slate-400 hover:text-white'
          )}
        >
          🌐 Universal ({plans.filter((p) => p.country === 'ALL').length})
        </button>
        {COUNTRY_LIST.map((c) => {
          const count = plans.filter((p) => p.country === c.code || (!p.country && c.code === 'PH')).length;
          return (
            <button
              key={c.code}
              onClick={() => setCountryFilter(c.code)}
              className={cn(
                'px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5',
                countryFilter === c.code
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-[#0E1525] border-slate-800 text-slate-400 hover:text-white'
              )}
            >
              <span>{c.flag}</span>
              <span>{c.code}</span>
              <span className="opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={cn(
            'p-4 rounded-xl border flex items-center gap-3 text-sm',
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          )}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span className="break-words">{feedback.msg}</span>
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredPlans.length === 0 ? (
          <div className="col-span-full py-14 sm:py-16 bg-[#0E1525] border border-dashed border-slate-700 rounded-2xl flex flex-col items-center justify-center text-center gap-4 px-5 sm:px-6">
            <ReceiptText className="w-10 h-10 text-slate-500" />
            <div className="space-y-1">
              <span className="font-bold text-sm text-white block">No Plans Found in This Region</span>
              <p className="text-xs text-slate-400">
                Create a custom plan or generate starter plans for this country.
              </p>
            </div>
            {countryFilter !== 'ALL_TABS' && countryFilter !== 'ALL' && (
              <button
                onClick={() => seedStarterPlans(countryFilter)}
                disabled={seedingCountry}
                className="px-5 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-xl flex items-center gap-2 transition-all disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                {seedingCountry
                  ? 'Creating Starter Plans...'
                  : `Add Starter Plans for ${COUNTRIES[countryFilter].shortName} (${COUNTRIES[countryFilter].currency})`}
              </button>
            )}
          </div>
        ) : (
          filteredPlans.map((p) => {
            const isUniversal = p.country === 'ALL';
            const planCountry = getCountryInfo(p.currency || p.country || 'PH');
            const currencyRef = isUniversal ? 'US' : planCountry.code;

            return (
              <div
                key={p.id}
                className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col gap-5 hover:border-blue-500/40 transition-all min-w-0"
              >
                <div className="flex justify-between items-start gap-3 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-400 mb-1">
                      <span>{isUniversal ? '🌐' : planCountry.flag}</span>
                      <span className="truncate">{isUniversal ? 'All Regions' : `${planCountry.shortName} · ${planCountry.currency}`}</span>
                    </div>
                    <h4 className="text-lg font-display font-bold text-white break-words">{p.name}</h4>
                  </div>

                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        setEditingPlan(p);
                        setFeedback(null);
                        setFormData({
                          name: p.name || '',
                          country: p.country || 'PH',
                          minAmount: p.minAmount || 0,
                          maxAmount: p.maxAmount || 0,
                          profitAmount: p.profitAmount || p.profitPercent || 0,
                          durationHours: p.durationHours || (p.durationDays ? p.durationDays * 24 : 8),
                          description: p.description || '',
                        });
                        setIsAdding(true);
                      }}
                      className="min-w-[40px] min-h-[40px] p-2 bg-slate-900 border border-slate-800 hover:border-blue-500 text-slate-300 hover:text-white rounded-lg transition-all flex items-center justify-center"
                      title="Edit Plan"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(p)}
                      className="min-w-[40px] min-h-[40px] p-2 bg-slate-900 border border-slate-800 hover:border-rose-500 text-slate-400 hover:text-rose-400 rounded-lg transition-all flex items-center justify-center"
                      title="Delete Plan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-3 border-t border-slate-800">
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block">Min – Max Range</span>
                    <span className="font-mono text-xs font-semibold text-white tabular-nums block break-words">
                      {formatCurrency(p.minAmount, currencyRef)} – {formatCurrency(p.maxAmount, currencyRef)}
                    </span>
                  </div>
                  <div className="text-left sm:text-right min-w-0">
                    <span className="text-[11px] text-slate-400 block">Duration</span>
                    <span className="font-mono text-xs font-semibold text-slate-200 tabular-nums">
                      {p.durationHours || p.durationDays * 24} Hours
                    </span>
                  </div>
                  <div className="sm:col-span-2 bg-[#070B14] border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <span className="text-xs text-slate-400">Profit at Minimum</span>
                    <span className="font-mono font-bold text-base text-emerald-400 tabular-nums break-words">
                      +{formatCurrency(p.profitAmount || 0, currencyRef)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Plan Modal */}
      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-3.5 sm:p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-[#0E1525] border border-slate-800 w-full max-w-xl rounded-2xl p-5 sm:p-8 flex flex-col gap-5 sm:gap-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center gap-3">
                <h3 className="text-lg sm:text-xl font-display font-bold text-white break-words">
                  {editingPlan ? 'Edit Investment Plan' : 'Create Investment Plan'}
                </h3>
                <button
                  onClick={() => {
                    setIsAdding(false);
                    setEditingPlan(null);
                  }}
                  className="min-w-[40px] min-h-[40px] p-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 hover:text-white flex items-center justify-center shrink-0"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-slate-400">Target Country / Currency</label>
                  <select
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value as CountryCode | 'ALL' })}
                    className="w-full bg-[#070B14] border border-slate-800 focus:border-blue-500 rounded-xl px-4 py-3 text-sm font-medium text-white outline-none"
                  >
                    {COUNTRY_LIST.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name} ({c.currency} {c.symbol})
                      </option>
                    ))}
                    <option value="ALL">🌐 Universal (Show in All Countries)</option>
                  </select>
                </div>

                <SettingsInput
                  label="Plan Name"
                  value={formData.name}
                  placeholder="e.g., US Treasury Vault"
                  onChange={(v) => setFormData({ ...formData, name: v })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SettingsInput
                    label={`Min Amount (${activeFormCurrencyLabel})`}
                    type="number"
                    value={formData.minAmount.toString()}
                    onChange={(v) => setFormData({ ...formData, minAmount: Number(v) })}
                  />
                  <SettingsInput
                    label={`Max Amount (${activeFormCurrencyLabel})`}
                    type="number"
                    value={formData.maxAmount.toString()}
                    onChange={(v) => setFormData({ ...formData, maxAmount: Number(v) })}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <SettingsInput
                      label={`Profit at Min (${activeFormCurrencyLabel})`}
                      type="number"
                      value={formData.profitAmount.toString()}
                      onChange={(v) => setFormData({ ...formData, profitAmount: Number(v) })}
                    />
                    <p className="text-[11px] text-slate-500">Scales proportionally with deposit amount</p>
                  </div>
                  <SettingsInput
                    label="Duration (Hours)"
                    type="number"
                    value={formData.durationHours.toString()}
                    onChange={(v) => setFormData({ ...formData, durationHours: Number(v) })}
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[48px] py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl mt-2 active:scale-[0.99] transition-all disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingPlan ? 'Update Plan' : 'Create Plan'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Plan Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-[#0E1525] border border-slate-800 w-full max-w-md rounded-2xl p-6 space-y-5 shadow-2xl"
            >
              <div className="space-y-2">
                <h3 className="text-lg font-display font-bold text-white">Delete Investment Plan?</h3>
                <p className="text-sm text-slate-400">
                  Are you sure you want to permanently remove <span className="text-white font-semibold">{deleteTarget.name}</span>? Existing active cycles will continue unaffected.
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-2.5 bg-slate-900 border border-slate-700 text-slate-300 font-semibold text-xs rounded-xl hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeletePlan}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-xl"
                >
                  Delete Plan
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- Users ---

const AdminUsers = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [adjustModal, setAdjustModal] = useState<{ user: any; mode: 'credit' | 'debit' } | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (s) => setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );
  }, []);

  const adjustBalance = async (uid: string, amount: number) => {
    try {
      await updateDoc(doc(db, 'users', uid), { balance: increment(amount) });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  };

  const handleCustomAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModal || !adjustAmount) return;
    const val = Math.abs(Number(adjustAmount));
    if (!val || val <= 0) return;
    setAdjusting(true);
    await adjustBalance(adjustModal.user.id, adjustModal.mode === 'credit' ? val : -val);
    setAdjusting(false);
    setAdjustModal(null);
    setAdjustAmount('');
  };

  const filtered = users.filter(
    (u) =>
      (u.username || '').toLowerCase().includes(search.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(search.toLowerCase()) ||
      (u.country || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-white break-words">Manage Users</h2>
          <p className="text-sm text-slate-400">Balances reflect each account&apos;s registered regional currency.</p>
        </div>
        <div className="relative w-full sm:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username, email, country..."
            className="w-full bg-[#0E1525] border border-slate-800 focus:border-blue-500 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white outline-none"
          />
        </div>
      </div>

      {/* Mobile User Cards */}
      <div className="grid gap-3 md:hidden">
        {filtered.map((u) => {
          const info = getCountryInfo(u.currency || u.country || 'PH');
          return (
            <div key={u.id} className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 flex flex-col gap-3.5 min-w-0">
              <div className="flex items-start justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-white break-words">{u.username}</span>
                    <span
                      className={cn(
                        'text-[10px] font-semibold px-2 py-0.5 rounded-md',
                        u.role === 'admin' ? 'bg-rose-500/15 text-rose-400' : 'bg-slate-800 text-slate-300'
                      )}
                    >
                      {u.role}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400 font-mono block break-all mt-0.5">{u.email}</span>
                  <span className="text-[11px] text-blue-400 font-mono block mt-0.5">Code: {u.referralCode}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-sm text-emerald-400 font-bold tabular-nums block">
                    {formatCurrency(u.balance || 0, info.code)}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {info.flag} {info.currency}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
                <span className="text-xs text-slate-400 truncate">Ref: {u.referredBy || 'Direct'}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setAdjustModal({ user: u, mode: 'credit' });
                      setAdjustAmount(String(info.defaultMinDeposit));
                    }}
                    className="px-3 py-2 min-h-[40px] bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Credit
                  </button>
                  <button
                    onClick={() => {
                      setAdjustModal({ user: u, mode: 'debit' });
                      setAdjustAmount(String(info.defaultMinDeposit));
                    }}
                    className="px-3 py-2 min-h-[40px] bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <Minus className="w-3.5 h-3.5" /> Debit
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop User Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-separate border-spacing-y-2.5">
          <thead>
            <tr className="text-xs font-medium text-slate-400">
              <th className="px-4 pb-1">User</th>
              <th className="px-4 pb-1">Region</th>
              <th className="px-4 pb-1">Balance</th>
              <th className="px-4 pb-1">Referred By</th>
              <th className="px-4 pb-1">Role</th>
              <th className="px-4 pb-1 text-right">Adjust Wallet</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => {
              const info = getCountryInfo(u.currency || u.country || 'PH');
              return (
                <tr key={u.id} className="bg-[#0E1525] border border-slate-800 hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-4 rounded-l-xl border-y border-l border-slate-800">
                    <div className="flex flex-col">
                      <span className="font-semibold text-sm text-white">{u.username}</span>
                      <span className="text-xs text-slate-400 font-mono">{u.email}</span>
                      <span className="text-[11px] text-blue-400 font-mono mt-0.5">Code: {u.referralCode}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4 border-y border-slate-800">
                    <div className="flex items-center gap-2 text-xs text-slate-200">
                      <span>{info.flag}</span>
                      <span>{info.shortName}</span>
                      <span className="font-mono text-slate-400">({info.currency})</span>
                    </div>
                  </td>
                  <td className="px-4 py-4 border-y border-slate-800 font-mono text-emerald-400 font-bold tabular-nums">
                    {formatCurrency(u.balance || 0, info.code)}
                  </td>
                  <td className="px-4 py-4 border-y border-slate-800">
                    <span className="text-xs text-slate-400">{u.referredBy || 'Direct'}</span>
                  </td>
                  <td className="px-4 py-4 border-y border-slate-800">
                    <span
                      className={cn(
                        'text-[11px] font-semibold px-2.5 py-1 rounded-lg',
                        u.role === 'admin' ? 'bg-rose-500/15 text-rose-400' : 'bg-slate-800 text-slate-300'
                      )}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-4 rounded-r-xl border-y border-r border-slate-800 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => {
                          setAdjustModal({ user: u, mode: 'credit' });
                          setAdjustAmount(String(info.defaultMinDeposit));
                        }}
                        className="px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 rounded-lg text-xs font-semibold flex items-center gap-1"
                        title="Credit balance"
                      >
                        <Plus className="w-3.5 h-3.5" /> Credit
                      </button>
                      <button
                        onClick={() => {
                          setAdjustModal({ user: u, mode: 'debit' });
                          setAdjustAmount(String(info.defaultMinDeposit));
                        }}
                        className="px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 rounded-lg text-xs font-semibold flex items-center gap-1"
                        title="Debit balance"
                      >
                        <Minus className="w-3.5 h-3.5" /> Debit
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Custom Balance Adjustment Modal */}
      <AnimatePresence>
        {adjustModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-[#0E1525] border border-slate-800 w-full max-w-md rounded-2xl p-6 space-y-5 shadow-2xl"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-display font-bold text-white">
                  {adjustModal.mode === 'credit' ? 'Credit' : 'Debit'} {adjustModal.user.username}
                </h3>
                <button
                  onClick={() => setAdjustModal(null)}
                  className="p-2 bg-slate-900 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCustomAdjust} className="space-y-4">
                {(() => {
                  const info = getCountryInfo(adjustModal.user.currency || adjustModal.user.country || 'PH');
                  return (
                    <>
                      <p className="text-xs text-slate-400">
                        Account Currency: {info.flag} {info.currency} · Current Balance:{' '}
                        <span className="text-white font-mono font-bold">
                          {formatCurrency(adjustModal.user.balance || 0, info.code)}
                        </span>
                      </p>
                      <SettingsInput
                        label={`Amount (${info.currency} ${info.symbol})`}
                        type="number"
                        value={adjustAmount}
                        onChange={setAdjustAmount}
                      />
                    </>
                  );
                })()}
                <button
                  type="submit"
                  disabled={adjusting}
                  className={cn(
                    'w-full py-3 rounded-xl font-semibold text-sm text-white transition-all',
                    adjustModal.mode === 'credit'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-rose-600 hover:bg-rose-500'
                  )}
                >
                  {adjusting ? 'Updating...' : `Confirm ${adjustModal.mode === 'credit' ? 'Credit' : 'Debit'}`}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- Deposits ---

const AdminDeposits = () => {
  const [deposits, setDeposits] = useState<any[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'deposits'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (s) => setDeposits(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'deposits')
    );
  }, []);

  const handleAction = async (dep: any, action: 'approved' | 'rejected') => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'deposits', dep.id), { status: action, reviewedAt: serverTimestamp() });
      if (action === 'approved') {
        batch.update(doc(db, 'users', dep.userId), { balance: increment(dep.amount) });
      }
      await batch.commit();
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'deposits/batch');
    }
  };

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <div className="min-w-0">
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-white break-words">Deposits Approval</h2>
        <p className="text-sm text-slate-400">Verify uploaded payment proofs across all country gateways.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {deposits.map((d) => {
          const info = getCountryInfo(d.currency || d.country || 'PH');
          return (
            <div key={d.id} className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 min-w-0">
              <div className="flex flex-wrap sm:flex-nowrap justify-between items-start gap-3 sm:gap-4 min-w-0">
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-blue-400 font-medium mb-1">
                    <span>{info.flag}</span>
                    <span>{info.currency}</span>
                    {d.paymentMethod && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{d.paymentMethod}</span>
                      </>
                    )}
                  </div>
                  <span className="font-bold text-base sm:text-lg text-white break-words">{d.username}</span>
                  <span className="text-xs text-slate-400 mt-0.5 break-words">
                    {d.createdAt ? format(d.createdAt.toDate?.() || new Date(d.createdAt), 'PPP pp') : 'Pending'}
                  </span>
                </div>
                <div className="text-left sm:text-right flex flex-col items-start sm:items-end shrink-0 max-w-full">
                  <span className="text-xl sm:text-2xl font-mono font-bold text-emerald-400 tabular-nums break-words">
                    {formatCurrency(d.amount, info.code)}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold px-2.5 py-0.5 rounded-lg mt-1 capitalize',
                      d.status === 'pending'
                        ? 'bg-amber-500/15 text-amber-400'
                        : d.status === 'approved'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-rose-500/15 text-rose-400'
                    )}
                  >
                    {d.status}
                  </span>
                </div>
              </div>

              <div className="h-44 sm:h-48 bg-[#070B14] border border-slate-800 rounded-xl overflow-hidden relative group">
                <img
                  src={d.proofUrl}
                  className="w-full h-full object-cover transition-transform group-hover:scale-105"
                  alt="Deposit proof"
                />
                <button
                  onClick={() => setPreviewUrl(d.proofUrl)}
                  className="absolute inset-0 bg-black/45 sm:bg-black/60 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity text-xs font-semibold text-white"
                >
                  <Eye className="w-5 h-5" /> View Receipt
                </button>
              </div>

              {d.status === 'pending' && (
                <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
                  <button
                    onClick={() => handleAction(d, 'approved')}
                    className="flex-1 min-h-[44px] py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm rounded-xl transition-all"
                  >
                    Approve Deposit
                  </button>
                  <button
                    onClick={() => handleAction(d, 'rejected')}
                    className="flex-1 min-h-[44px] py-3 bg-slate-900 border border-slate-700 hover:border-rose-500 text-rose-400 font-semibold text-sm rounded-xl transition-all"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Receipt Lightbox Modal */}
      <AnimatePresence>
        {previewUrl && (
          <div
            onClick={() => setPreviewUrl(null)}
            className="fixed inset-0 bg-black/90 backdrop-blur-md z-[110] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full bg-[#0E1525] border border-slate-800 rounded-2xl p-4"
            >
              <button
                onClick={() => setPreviewUrl(null)}
                className="absolute top-3 right-3 p-2 bg-slate-900 text-white rounded-xl hover:bg-slate-800 z-10"
              >
                <X className="w-5 h-5" />
              </button>
              <img src={previewUrl} alt="Receipt Full View" className="w-full max-h-[80vh] object-contain rounded-xl" />
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- Withdrawals ---

const AdminWithdrawals = () => {
  const [withdrawals, setWithdrawals] = useState<any[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'withdrawals'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (s) => setWithdrawals(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawals')
    );
  }, []);

  const handleAction = async (wit: any, action: 'approved' | 'rejected') => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'withdrawals', wit.id), { status: action });
      if (action === 'rejected') {
        batch.update(doc(db, 'users', wit.userId), { balance: increment(wit.amount) });
      }
      await batch.commit();
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'withdrawals/batch');
    }
  };

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <div className="min-w-0">
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-white break-words">Withdrawals Approval</h2>
        <p className="text-sm text-slate-400">Process user payouts in their local country currency.</p>
      </div>

      <div className="flex flex-col gap-4">
        {withdrawals.map((w) => {
          const info = getCountryInfo(w.currency || w.country || 'PH');
          return (
            <div
              key={w.id}
              className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 min-w-0"
            >
              <div className="flex flex-col gap-1 md:border-r md:border-slate-800 md:pr-6 min-w-0">
                <div className="flex items-center gap-2 text-xs text-blue-400 font-medium">
                  <span>{info.flag}</span>
                  <span>{info.currency}</span>
                </div>
                <span className="font-bold text-white break-words">{w.username}</span>
                <span className="text-xs text-slate-400 break-all max-w-md">{w.bankDetails}</span>
              </div>

              <div className="flex flex-wrap items-center gap-4 sm:gap-6 min-w-0">
                <div className="min-w-0">
                  <span className="text-[11px] text-slate-400 block">Gross</span>
                  <span className="font-mono text-sm line-through text-slate-500 tabular-nums break-words">
                    {formatCurrency(w.amount, info.code)}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] text-emerald-400 block">Net Payout</span>
                  <span className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums break-words">
                    {formatCurrency(w.netAmount, info.code)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {w.status === 'pending' ? (
                  <>
                    <button
                      onClick={() => handleAction(w, 'approved')}
                      className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-xs transition-all"
                    >
                      Complete Transfer
                    </button>
                    <button
                      onClick={() => handleAction(w, 'rejected')}
                      className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 rounded-xl font-semibold text-xs transition-all"
                    >
                      Reject
                    </button>
                  </>
                ) : (
                  <span
                    className={cn(
                      'px-4 py-2 rounded-xl text-xs font-semibold capitalize',
                      w.status === 'approved' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                    )}
                  >
                    {w.status}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// --- Country Payment Methods & Global Settings ---

const AdminSettings = () => {
  const [settings, setSettings] = useState<SystemSettings>({
    gcashName: '',
    gcashNumber: '',
    withdrawalFeePercent: 10,
    minWithdrawal: 1000,
    maxWithdrawal: 100000,
    referralBonus: 2000,
    whatsappAdmin: '',
    whatsappGroup: '',
    countryConfigs: {},
  });
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>('US');
  const [loading, setLoading] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Payment method editor state
  const [editingMethod, setEditingMethod] = useState<CountryPaymentMethod | null>(null);
  const [methodModalOpen, setMethodModalOpen] = useState(false);
  const [methodForm, setMethodForm] = useState<CountryPaymentMethod>({
    id: '',
    name: '',
    accountName: '',
    accountNumber: '',
    bankOrNetwork: '',
    instructions: '',
    isActive: true,
  });

  useEffect(() => {
    getDoc(doc(db, 'settings', 'global')).then((s) => {
      if (s.exists()) {
        setSettings((prev) => ({ ...prev, ...(s.data() as SystemSettings) }));
      }
    });
  }, []);

  const currentCountryInfo = COUNTRIES[selectedCountry];
  const currentConfig: CountryAdminConfig = getCountryConfig(selectedCountry, settings);

  const updateSelectedCountryConfig = (patch: Partial<CountryAdminConfig>) => {
    setSettings((prev) => ({
      ...prev,
      countryConfigs: {
        ...(prev.countryConfigs || {}),
        [selectedCountry]: {
          ...currentConfig,
          ...patch,
        },
      },
    }));
  };

  const openAddMethod = () => {
    setEditingMethod(null);
    setMethodForm({
      id: `${selectedCountry.toLowerCase()}-${Date.now()}`,
      name: '',
      accountName: '',
      accountNumber: '',
      bankOrNetwork: '',
      instructions: '',
      isActive: true,
    });
    setMethodModalOpen(true);
  };

  const openEditMethod = (method: CountryPaymentMethod) => {
    setEditingMethod(method);
    setMethodForm({ ...method });
    setMethodModalOpen(true);
  };

  const handleSaveMethod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!methodForm.name.trim() || !methodForm.accountName.trim() || !methodForm.accountNumber.trim()) {
      return;
    }

    const existing = currentConfig.paymentMethods || [];
    const updatedList = editingMethod
      ? existing.map((m) => (m.id === editingMethod.id ? { ...methodForm } : m))
      : [...existing, { ...methodForm, id: methodForm.id || `${selectedCountry.toLowerCase()}-${Date.now()}` }];

    updateSelectedCountryConfig({ paymentMethods: updatedList });
    setMethodModalOpen(false);
    setEditingMethod(null);
  };

  const toggleMethodActive = (id: string) => {
    const updatedList = currentConfig.paymentMethods.map((m) =>
      m.id === id ? { ...m, isActive: !m.isActive } : m
    );
    updateSelectedCountryConfig({ paymentMethods: updatedList });
  };

  const deleteMethod = (id: string) => {
    const updatedList = currentConfig.paymentMethods.filter((m) => m.id !== id);
    updateSelectedCountryConfig({ paymentMethods: updatedList });
  };

  const saveSettings = async () => {
    setLoading(true);
    setSaveFeedback(null);
    try {
      const phConfig = getCountryConfig('PH', settings);
      const firstPhMethod = phConfig.paymentMethods.find((m) => m.isActive) || phConfig.paymentMethods[0];

      const payload: SystemSettings = {
        ...settings,
        gcashName: firstPhMethod?.accountName || settings.gcashName || '',
        gcashNumber: firstPhMethod?.accountNumber || settings.gcashNumber || '',
        minWithdrawal: phConfig.minWithdrawal,
        maxWithdrawal: phConfig.maxWithdrawal,
        withdrawalFeePercent: phConfig.withdrawalFeePercent,
        referralBonus: phConfig.referralBonus,
      };

      await setDoc(doc(db, 'settings', 'global'), payload);
      setSettings(payload);
      setSaveFeedback({
        type: 'success',
        msg: `Saved regional settings & payment methods (${currentCountryInfo.flag} ${currentCountryInfo.shortName} updated).`,
      });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/global');
      setSaveFeedback({ type: 'error', msg: err.message || 'Failed to save settings.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-white break-words">Region & Payment Settings</h2>
          <p className="text-sm text-slate-400">
            Configure local deposit channels, fees, limits, and bonuses independently for each country.
          </p>
        </div>
        <button
          onClick={saveSettings}
          disabled={loading}
          className="px-6 py-3 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl flex items-center gap-2 shadow-lg shadow-blue-600/20 self-start sm:self-auto disabled:opacity-50 shrink-0"
        >
          <Save className="w-4 h-4" /> {loading ? 'Saving...' : 'Save All Changes'}
        </button>
      </div>

      {saveFeedback && (
        <div
          className={cn(
            'p-4 rounded-xl border flex items-center gap-3 text-sm',
            saveFeedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          )}
        >
          {saveFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span className="break-words">{saveFeedback.msg}</span>
        </div>
      )}

      {/* Country Selector Tabs */}
      <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3 min-w-0">
        <span className="text-xs font-medium text-slate-400 block">Select Country Configuration</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {COUNTRY_LIST.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setSelectedCountry(c.code)}
              className={cn(
                'p-3 rounded-xl border text-left transition-all flex flex-col gap-1 min-w-0',
                selectedCountry === c.code
                  ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20'
                  : 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-white'
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-lg">{c.flag}</span>
                <span className="text-[11px] font-mono font-bold">{c.currency}</span>
              </div>
              <span className="text-xs font-semibold truncate">{c.shortName}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Selected Country Payment Methods */}
      <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-2xl shrink-0">{currentCountryInfo.flag}</span>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-display font-bold text-white break-words">
                {currentCountryInfo.name} Payment Methods ({currentCountryInfo.currency})
              </h3>
              <p className="text-xs text-slate-400">
                Shown to {currentCountryInfo.shortName} users on the Deposit page. Click &quot;Save All Changes&quot; after editing.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openAddMethod}
            className="px-4 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 self-start sm:self-auto shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Payment Method
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentConfig.paymentMethods.map((method) => (
            <div
              key={method.id}
              className={cn(
                'p-4 sm:p-5 rounded-xl border flex flex-col gap-3 transition-all min-w-0',
                method.isActive
                  ? 'bg-[#070B14] border-slate-800'
                  : 'bg-[#070B14]/50 border-slate-800/50 opacity-60'
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-sm text-white break-words">{method.name}</h4>
                    {method.bankOrNetwork && <p className="text-xs text-blue-400 break-words">{method.bankOrNetwork}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleMethodActive(method.id)}
                    className={cn(
                      'px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-semibold',
                      method.isActive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-800 text-slate-400'
                    )}
                  >
                    {method.isActive ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditMethod(method)}
                    className="min-w-[34px] min-h-[34px] p-1.5 bg-slate-900 border border-slate-800 text-slate-300 hover:text-white rounded-lg flex items-center justify-center"
                    title="Edit method"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMethod(method.id)}
                    className="min-w-[34px] min-h-[34px] p-1.5 bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 rounded-lg flex items-center justify-center"
                    title="Delete method"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#0E1525] p-3 rounded-lg border border-slate-800/80 min-w-0">
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block">Account Holder</span>
                  <span className="font-semibold text-white break-words block">{method.accountName}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block">Account / Wallet</span>
                  <span className="font-mono text-white break-all block">{method.accountNumber}</span>
                </div>
              </div>

              {method.instructions && <p className="text-xs text-slate-400 break-words">{method.instructions}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* Limits & Bonuses + Global Support */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <SettingsBox title={`${currentCountryInfo.flag} ${currentCountryInfo.shortName} Limits & Fees (${currentCountryInfo.currency})`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SettingsInput
              label={`Min Deposit (${currentCountryInfo.symbol})`}
              type="number"
              value={currentConfig.minDeposit.toString()}
              onChange={(v) => updateSelectedCountryConfig({ minDeposit: Math.max(50, Number(v)) })}
            />
            <SettingsInput
              label="Withdrawal Fee (%)"
              type="number"
              value={currentConfig.withdrawalFeePercent.toString()}
              onChange={(v) => updateSelectedCountryConfig({ withdrawalFeePercent: Number(v) })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SettingsInput
              label={`Min Withdraw (${currentCountryInfo.symbol})`}
              type="number"
              value={currentConfig.minWithdrawal.toString()}
              onChange={(v) => updateSelectedCountryConfig({ minWithdrawal: Math.max(50, Number(v)) })}
            />
            <SettingsInput
              label={`Max Withdraw (${currentCountryInfo.symbol})`}
              type="number"
              value={currentConfig.maxWithdrawal.toString()}
              onChange={(v) => updateSelectedCountryConfig({ maxWithdrawal: Number(v) })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SettingsInput
              label={`Min Loan (${currentCountryInfo.symbol})`}
              type="number"
              value={currentConfig.minLoan.toString()}
              onChange={(v) => updateSelectedCountryConfig({ minLoan: Number(v) })}
            />
            <SettingsInput
              label={`Max Loan (${currentCountryInfo.symbol})`}
              type="number"
              value={currentConfig.maxLoan.toString()}
              onChange={(v) => updateSelectedCountryConfig({ maxLoan: Number(v) })}
            />
          </div>
          <SettingsInput
            label={`Referral Bonus (${currentCountryInfo.symbol})`}
            type="number"
            value={currentConfig.referralBonus.toString()}
            onChange={(v) => updateSelectedCountryConfig({ referralBonus: Number(v) })}
          />
          <p className="text-[11px] text-slate-500">
            Note: Minimum deposit and withdrawal thresholds are clamped to at least 50 units for platform compliance.
          </p>
        </SettingsBox>

        <SettingsBox title="Global Support Channels">
          <SettingsInput
            label="WhatsApp Admin Link"
            value={settings.whatsappAdmin || ''}
            placeholder="https://wa.me/..."
            onChange={(v) => setSettings({ ...settings, whatsappAdmin: v })}
          />
          <SettingsInput
            label="WhatsApp Group Link"
            value={settings.whatsappGroup || ''}
            placeholder="https://chat.whatsapp.com/..."
            onChange={(v) => setSettings({ ...settings, whatsappGroup: v })}
          />
          <div className="bg-[#070B14] border border-slate-800 rounded-xl p-4 space-y-1">
            <p className="text-xs font-semibold text-white">Philippines Legacy Sync Active</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              The primary active payment method for Philippines (PH) automatically syncs to legacy top-level fields so older accounts remain seamlessly supported.
            </p>
          </div>
        </SettingsBox>
      </div>

      {/* Add / Edit Payment Method Modal */}
      <AnimatePresence>
        {methodModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-3.5 sm:p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-[#0E1525] border border-slate-800 w-full max-w-lg rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center gap-3">
                <h3 className="text-lg font-display font-bold text-white break-words">
                  {editingMethod ? 'Edit Payment Method' : `Add ${currentCountryInfo.shortName} Payment Method`}
                </h3>
                <button
                  onClick={() => setMethodModalOpen(false)}
                  className="min-w-[40px] min-h-[40px] p-2 bg-slate-900 rounded-lg text-slate-400 hover:text-white flex items-center justify-center shrink-0"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveMethod} className="space-y-4">
                <SettingsInput
                  label="Gateway / Method Name"
                  placeholder="e.g., Zelle Instant, GCash, SEPA, USDT TRC20"
                  value={methodForm.name}
                  onChange={(v) => setMethodForm({ ...methodForm, name: v })}
                />
                <SettingsInput
                  label="Account Holder Name"
                  placeholder="e.g., Freedom Capital LLC"
                  value={methodForm.accountName}
                  onChange={(v) => setMethodForm({ ...methodForm, accountName: v })}
                />
                <SettingsInput
                  label="Account Number / Email / IBAN / Wallet"
                  placeholder="e.g., treasury@freedomcapital.us or 09123456789"
                  value={methodForm.accountNumber}
                  onChange={(v) => setMethodForm({ ...methodForm, accountNumber: v })}
                />
                <SettingsInput
                  label="Bank / Network (Optional)"
                  placeholder="e.g., Chase Bank · Routing 021000021"
                  value={methodForm.bankOrNetwork || ''}
                  onChange={(v) => setMethodForm({ ...methodForm, bankOrNetwork: v })}
                />
                <SettingsInput
                  label="Deposit Instructions (Optional)"
                  placeholder="e.g., Include your username as memo and upload confirmation screenshot."
                  value={methodForm.instructions || ''}
                  onChange={(v) => setMethodForm({ ...methodForm, instructions: v })}
                />

                <label className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={methodForm.isActive}
                    onChange={(e) => setMethodForm({ ...methodForm, isActive: e.target.checked })}
                    className="rounded border-slate-700 bg-slate-900 text-blue-600"
                  />
                  <span>Active (visible to {currentCountryInfo.shortName} users)</span>
                </label>

                <button
                  type="submit"
                  className="w-full min-h-[48px] py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl"
                >
                  {editingMethod ? 'Update Method' : 'Add Method'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const SettingsBox = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col gap-5 min-w-0">
    <h4 className="text-sm font-display font-bold text-white border-b border-slate-800 pb-3 break-words">{title}</h4>
    {children}
  </div>
);

const SettingsInput = ({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) => (
  <div className="flex flex-col gap-1.5 min-w-0">
    <label className="text-xs font-medium text-slate-400 break-words">{label}</label>
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full min-w-0 bg-[#070B14] border border-slate-800 focus:border-blue-500 rounded-xl px-4 py-3 text-sm font-medium text-white outline-none transition-colors tabular-nums"
    />
  </div>
);

// --- Live Chats ---

const AdminChats = () => {
  const [chats, setChats] = useState<any[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    return onSnapshot(
      collection(db, 'chats'),
      (s) => setChats(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );
  }, []);

  useEffect(() => {
    if (!selectedChatId) return;
    const q = query(collection(db, 'chats', selectedChatId, 'messages'), orderBy('timestamp', 'asc'));
    return onSnapshot(
      q,
      (s) => setMessages(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => handleFirestoreError(err, OperationType.LIST, `chats/${selectedChatId}/messages`)
    );
  }, [selectedChatId]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedChatId) return;

    const text = replyText;
    setReplyText('');

    const batch = writeBatch(db);
    batch.update(doc(db, 'chats', selectedChatId), {
      lastMessage: text,
      lastMessageAt: serverTimestamp(),
      lastMessageSenderId: 'admin',
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'chats', selectedChatId, 'messages')), {
      text,
      senderId: 'admin',
      isAdmin: true,
      timestamp: serverTimestamp(),
    });

    await batch.commit();
  };

  return (
    <div className="h-full flex flex-col lg:flex-row gap-5 sm:gap-6 min-w-0">
      <div className="w-full lg:w-80 flex flex-col gap-4 min-w-0">
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-white break-words">Support Inbox</h2>
        <div className="flex flex-col gap-2 overflow-y-auto pr-1 max-h-64 lg:max-h-none">
          {chats.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedChatId(c.id)}
              className={cn(
                'p-3.5 sm:p-4 rounded-xl border text-left transition-all min-w-0',
                selectedChatId === c.id
                  ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/20'
                  : 'bg-[#0E1525] border-slate-800 hover:border-slate-700 text-slate-200'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    'w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0',
                    selectedChatId === c.id ? 'bg-white/20 text-white' : 'bg-slate-900 text-blue-400'
                  )}
                >
                  {(c.username || c.id)[0].toUpperCase()}
                </div>
                <div className="flex flex-col overflow-hidden min-w-0 flex-1">
                  <span className="font-semibold text-sm truncate">{c.username || c.id}</span>
                  <span className="text-xs opacity-75 truncate">{c.lastMessage || 'Active Chat'}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 bg-[#0E1525] border border-slate-800 rounded-2xl flex flex-col overflow-hidden min-h-[420px] sm:min-h-[540px] min-w-0">
        {selectedChatId ? (
          <>
            <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap justify-between items-center gap-2 min-w-0">
              <span className="font-semibold text-xs text-slate-400 break-all">Conversation: {selectedChatId}</span>
              <span className="text-xs font-medium text-emerald-400 shrink-0">Connected</span>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {messages.map((m, i) => (
                <div key={i} className={cn('flex flex-col min-w-0', m.isAdmin ? 'items-end' : 'items-start')}>
                  <div
                    className={cn(
                      'max-w-[85%] sm:max-w-[80%] px-4 py-3 rounded-2xl text-sm break-words',
                      m.isAdmin
                        ? 'bg-blue-600 text-white rounded-tr-sm'
                        : 'bg-[#070B14] text-slate-100 rounded-tl-sm border border-slate-800'
                    )}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleReply} className="p-3 sm:p-4 bg-[#070B14] border-t border-slate-800 flex gap-2.5 sm:gap-3 min-w-0">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="flex-1 min-w-0 bg-[#0E1525] border border-slate-800 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white outline-none"
                placeholder="Write a reply..."
              />
              <button className="px-5 sm:px-6 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl transition-all shrink-0">
                Send
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-8 sm:p-12 text-slate-500">
            <MessageSquare className="w-14 h-14 opacity-50" />
            <p className="text-sm font-medium">Select a user conversation to reply</p>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Loans ---

const AdminLoans = () => {
  const [loans, setLoans] = useState<LoanApplication[]>([]);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    const q = query(collection(db, 'loanApplications'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (s) => setLoans(s.docs.map((d) => ({ id: d.id, ...d.data() } as LoanApplication))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'loanApplications')
    );
  }, []);

  const handleAction = async (loan: LoanApplication, status: string) => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'loanApplications', loan.id), { status });

      if (status === 'approved') {
        batch.update(doc(db, 'users', loan.userId), {
          balance: increment(loan.amountRequested),
        });
      }

      await batch.commit();
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, `loanApplications/${loan.id}`);
    }
  };

  const filteredLoans = loans.filter((l) => filter === 'all' || l.status === filter);

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-white break-words">Loan Applications</h2>
          <p className="text-sm text-slate-400">Underwrite regional credit requests across all currencies.</p>
        </div>
        <div className="flex bg-[#0E1525] p-1 rounded-xl border border-slate-800 overflow-x-auto max-w-full no-scrollbar">
          {['all', 'processing', 'pending', 'approved', 'rejected'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold capitalize transition-all whitespace-nowrap shrink-0',
                filter === f ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filteredLoans.length === 0 ? (
          <div className="py-16 bg-[#0E1525] border border-dashed border-slate-700 rounded-2xl flex flex-col items-center justify-center text-center gap-3 px-4">
            <Wallet className="w-10 h-10 text-slate-500" />
            <span className="font-semibold text-sm text-slate-400">No applications in this status</span>
          </div>
        ) : (
          filteredLoans.map((l) => {
            const info = getCountryInfo(l.currency || l.country || 'PH');
            return (
              <div
                key={l.id}
                className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6 min-w-0"
              >
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 shrink-0">
                    <UserIcon className="w-6 h-6" />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-blue-400 font-medium">
                      <span>{info.flag}</span>
                      <span>{info.currency}</span>
                    </div>
                    <h4 className="text-base sm:text-lg font-display font-bold text-white break-words">{l.fullName}</h4>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                      <span className="break-all">{l.phoneNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-200 font-medium break-words">{l.bankName}</span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-mono break-all">REF: {l.id}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5 flex-1 lg:max-w-2xl border-t lg:border-t-0 lg:border-l border-slate-800 pt-4 lg:pt-0 lg:pl-6 min-w-0">
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block">Requested</span>
                    <span className="text-sm sm:text-base font-mono font-bold text-white tabular-nums break-words">
                      {formatCurrency(l.amountRequested, info.code)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block">Monthly Income</span>
                    <span className="text-sm sm:text-base font-mono font-semibold text-slate-300 tabular-nums break-words">
                      {formatCurrency(l.monthlyIncome, info.code)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block">Submitted</span>
                    <span className="text-xs font-medium text-slate-300 break-words">
                      {l.createdAt ? format(l.createdAt.toDate?.() || new Date(l.createdAt), 'MMM dd, HH:mm') : '-'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block mb-1">Status</span>
                    <span
                      className={cn(
                        'text-xs font-semibold px-2.5 py-0.5 rounded-lg capitalize inline-block',
                        l.status === 'processing'
                          ? 'bg-blue-500/15 text-blue-400'
                          : l.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : l.status === 'rejected'
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-slate-800 text-slate-300'
                      )}
                    >
                      {l.status}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t lg:border-t-0 border-slate-800 pt-4 lg:pt-0">
                  <button
                    onClick={() => handleAction(l, 'approved')}
                    className="flex-1 lg:flex-none min-w-[44px] min-h-[44px] p-3 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500 hover:text-white rounded-xl transition-all flex items-center justify-center"
                    title="Approve Loan"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handleAction(l, 'rejected')}
                    className="flex-1 lg:flex-none min-w-[44px] min-h-[44px] p-3 bg-rose-500/10 text-rose-400 hover:bg-rose-500 hover:text-white rounded-xl transition-all flex items-center justify-center"
                    title="Reject Loan"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handleAction(l, 'processing')}
                    className="flex-1 lg:flex-none min-w-[44px] min-h-[44px] p-3 bg-blue-500/10 text-blue-400 hover:bg-blue-500 hover:text-white rounded-xl transition-all flex items-center justify-center"
                    title="Set Processing"
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

// --- Maintenance ---

const AdminMaintenance = () => {
  const [isResetting, setIsResetting] = useState(false);
  const [confirmStep, setConfirmStep] = useState(0);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const { user } = useAuth();

  const handleSystemReset = async () => {
    setConfirmStep(0);
    setStatusMessage(null);
    setIsResetting(true);

    try {
      const collectionsToClear = ['deposits', 'withdrawals', 'loanApplications', 'investments', 'chats'];

      for (const collName of collectionsToClear) {
        const snapshot = await getDocs(collection(db, collName));
        const batchSize = 500;

        for (let i = 0; i < snapshot.docs.length; i += batchSize) {
          const batch = writeBatch(db);
          const chunk = snapshot.docs.slice(i, i + batchSize);

          for (const docSnap of chunk) {
            if (collName === 'chats') {
              const messagesSnap = await getDocs(collection(db, 'chats', docSnap.id, 'messages'));
              if (!messagesSnap.empty) {
                for (let j = 0; j < messagesSnap.docs.length; j += 500) {
                  const msgBatch = writeBatch(db);
                  messagesSnap.docs.slice(j, j + 500).forEach((m) => msgBatch.delete(m.ref));
                  await msgBatch.commit();
                }
              }
            }
            batch.delete(docSnap.ref);
          }
          await batch.commit();
        }
      }

      const usersSnap = await getDocs(collection(db, 'users'));
      let deletedUsers = 0;

      for (let i = 0; i < usersSnap.docs.length; i += 500) {
        const userBatch = writeBatch(db);
        const chunk = usersSnap.docs.slice(i, i + 500);
        let batchOps = 0;

        for (const uDoc of chunk) {
          const userData = uDoc.data();
          const isAdminUser = uDoc.id === user?.uid || userData.role === 'admin';

          if (!isAdminUser) {
            userBatch.delete(uDoc.ref);
            deletedUsers++;
            batchOps++;
          }
        }

        if (batchOps > 0) {
          await userBatch.commit();
        }
      }

      setStatusMessage({
        type: 'success',
        msg: `System reset complete (${deletedUsers} non-admin accounts cleared). Settings and investment plans were preserved.`,
      });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'system/reset');
      setStatusMessage({ type: 'error', msg: err.message || 'Error during system reset.' });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8 min-w-0">
      <div className="space-y-1 min-w-0">
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-white break-words">System Maintenance</h2>
        <p className="text-sm text-slate-400">Critical administrative data management tools.</p>
      </div>

      {statusMessage && (
        <div
          className={cn(
            'p-4 rounded-xl border flex items-center gap-3 text-sm',
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          )}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span className="break-words">{statusMessage.msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-rose-500/5 border border-rose-500/20 rounded-2xl p-5 sm:p-8 flex flex-col gap-5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-rose-500/15 flex items-center justify-center text-rose-400 border border-rose-500/20">
            <Trash2 className="w-6 h-6" />
          </div>

          <div className="space-y-1.5 min-w-0">
            <h3 className="text-lg sm:text-xl font-display font-bold text-white break-words">Full System Reset</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Permanently wipe non-admin user accounts, balances, deposits, withdrawals, loans, and chat history to start fresh.
            </p>
          </div>

          <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 space-y-1.5 text-xs text-rose-200">
            <p className="font-semibold text-rose-300">Wipe Scope:</p>
            <p>• All non-admin user accounts</p>
            <p>• All deposits, withdrawals & investments</p>
            <p>• All loan applications & support chats</p>
          </div>

          <button
            onClick={() => setConfirmStep(1)}
            disabled={isResetting}
            className="w-full min-h-[48px] py-3.5 rounded-xl font-semibold text-sm bg-rose-600 hover:bg-rose-500 text-white transition-all disabled:opacity-50"
          >
            {isResetting ? 'Processing Reset...' : 'Initiate Factory Reset'}
          </button>
        </div>

        <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-5 sm:p-8 flex flex-col gap-5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400 border border-emerald-500/20">
            <Check className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h3 className="text-lg sm:text-xl font-display font-bold text-white break-words">Preservation Policy</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              The following system configurations are automatically protected during reset operations.
            </p>
          </div>
          <div className="flex flex-col gap-3 mt-1">
            <PreservedNode label="Admin Credentials" desc="Your admin access remains active" />
            <PreservedNode label="Regional Investment Plans" desc="Configured country tiers stay intact" />
            <PreservedNode label="Country Payment Settings" desc="Payment gateways & limits remain saved" />
          </div>
        </div>
      </div>

      {/* Two-step Reset Confirmation Modal */}
      <AnimatePresence>
        {confirmStep > 0 && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-[#0E1525] border border-rose-500/30 w-full max-w-md rounded-2xl p-6 space-y-5 shadow-2xl"
            >
              <div className="space-y-2">
                <h3 className="text-lg font-display font-bold text-white">
                  {confirmStep === 1 ? 'Confirm System Wipe (Step 1 of 2)' : 'Final Confirmation (Step 2 of 2)'}
                </h3>
                <p className="text-sm text-slate-400">
                  {confirmStep === 1
                    ? 'This will permanently delete all non-admin users, transaction histories, loan records, and chat logs.'
                    : 'This action cannot be undone. Proceed with deleting all user and transaction records?'}
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setConfirmStep(0)}
                  className="flex-1 py-2.5 bg-slate-900 border border-slate-700 text-slate-300 font-semibold text-xs rounded-xl hover:text-white"
                >
                  Cancel
                </button>
                {confirmStep === 1 ? (
                  <button
                    onClick={() => setConfirmStep(2)}
                    className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-xl"
                  >
                    Continue
                  </button>
                ) : (
                  <button
                    onClick={handleSystemReset}
                    className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-xl"
                  >
                    Execute Full Reset
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const PreservedNode = ({ label, desc }: { label: string; desc: string }) => (
  <div className="flex items-center gap-3 bg-[#0E1525] p-3.5 rounded-xl border border-slate-800">
    <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
    <div className="flex flex-col">
      <span className="text-xs font-semibold text-white">{label}</span>
      <span className="text-[11px] text-slate-400">{desc}</span>
    </div>
  </div>
);
