/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { MessageSquare } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export const FloatingSupport: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isChatPage = location.pathname === '/chat';

  if (isChatPage) return null;

  return (
    <motion.button
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.94 }}
      onClick={() => navigate('/chat')}
      aria-label="Open Live Support"
      title="Live Support"
      className={cn(
        'fixed bottom-24 lg:bottom-6 right-5 z-40 w-13 h-13 rounded-2xl bg-blue-600 hover:bg-blue-500 flex items-center justify-center text-white shadow-lg shadow-blue-600/30 border border-blue-400/30 transition-colors group'
      )}
    >
      <MessageSquare className="w-5 h-5 group-hover:scale-105 transition-transform" />
    </motion.button>
  );
};
