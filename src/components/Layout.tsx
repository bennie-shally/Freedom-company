/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { TopNav } from './TopNav';
import { BottomNav } from './BottomNav';
import { Footer } from './Footer';
import { FloatingSupport } from './FloatingSupport';

export const Layout: React.FC = () => {
  const location = useLocation();
  const hideNav = ['/login', '/register', '/admin/login', '/landing', '/chat', '/loan-info'].includes(location.pathname);
  const isAdminPage = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-clip bg-[#070B14] text-slate-100">
      {/* Subtle Atmospheric Glows */}
      <div className="blob-blue -top-24 -right-24 opacity-50" />
      <div className="blob-emerald top-1/2 -left-24 opacity-30" />

      {!hideNav && !isAdminPage && <TopNav />}

      <main className={`flex-1 relative z-10 min-w-0 ${!hideNav && !isAdminPage ? 'pt-16 sm:pt-20 pb-20 sm:pb-24' : ''}`}>
        <Outlet />
      </main>

      {!hideNav && !isAdminPage && <BottomNav />}
      {!hideNav && !isAdminPage && <FloatingSupport />}
      {!hideNav && !isAdminPage && <Footer />}
    </div>
  );
};
