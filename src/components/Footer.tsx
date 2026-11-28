/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="py-8 px-6 text-center border-t border-slate-800/60 bg-[#070B14] pb-24 lg:pb-8">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <p>Freedom Company © 2026 · Global Multi-Currency Investment Gateway</p>
        <span className="text-xs text-slate-600">All Rights Reserved</span>
      </div>
    </footer>
  );
};
