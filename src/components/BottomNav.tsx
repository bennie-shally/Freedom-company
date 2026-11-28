/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, BarChart2, Users, UserCircle, Banknote } from 'lucide-react';
import { cn } from '../lib/utils';

export const BottomNav: React.FC = () => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 h-16 items-center bg-[#070B14]/95 border-t border-slate-800/80 backdrop-blur-xl px-1 sm:px-4 lg:hidden">
      <NavItem to="/" icon={<Home className="h-5 w-5 shrink-0" />} label="Home" />
      <NavItem to="/plans" icon={<BarChart2 className="h-5 w-5 shrink-0" />} label="Plans" />
      <NavItem to="/loans" icon={<Banknote className="h-5 w-5 shrink-0" />} label="Loans" />
      <NavItem to="/referral" icon={<Users className="h-5 w-5 shrink-0" />} label="Invite" />
      <NavItem to="/profile" icon={<UserCircle className="h-5 w-5 shrink-0" />} label="Profile" />
    </nav>
  );
};

const NavItem: React.FC<{ to: string; icon: React.ReactNode; label: string }> = ({ to, icon, label }) => {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl transition-colors min-w-0 min-h-[44px]",
          isActive ? "text-blue-400" : "text-slate-400 hover:text-slate-200"
        )
      }
    >
      {icon}
      <span className="text-[11px] font-medium leading-none truncate max-w-full">{label}</span>
    </NavLink>
  );
};
