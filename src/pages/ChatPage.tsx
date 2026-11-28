/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Send, ArrowLeft, User, ShieldCheck } from 'lucide-react';
import { format } from 'date-fns';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';

export const ChatPage: React.FC = () => {
  const { user, userData, countryInfo } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'chats', user.uid, 'messages'), orderBy('timestamp', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setMessages(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
        setLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `chats/${user.uid}/messages`);
      }
    );

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !user) return;

    const messageToSend = inputText;
    setInputText('');

    try {
      await setDoc(
        doc(db, 'chats', user.uid),
        {
          lastMessage: messageToSend,
          lastMessageAt: serverTimestamp(),
          lastMessageSenderId: user.uid,
          username: userData?.username || 'User',
          country: countryInfo.code,
          currency: countryInfo.currency,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await addDoc(collection(db, 'chats', user.uid, 'messages'), {
        senderId: user.uid,
        text: messageToSend,
        timestamp: serverTimestamp(),
        isAdmin: false,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `chats/${user.uid}/messages`);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#070B14] flex flex-col z-[100] overflow-x-clip">
      <header className="h-16 flex items-center justify-between px-3.5 sm:px-6 border-b border-slate-800 bg-[#0E1525]/90 backdrop-blur-md shrink-0 min-w-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => window.history.back()}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-slate-800 text-slate-300 hover:text-white shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm text-white leading-tight truncate">Freedom Support</p>
              <p className="text-xs text-emerald-400 leading-tight truncate">
                Online · {countryInfo.flag} {countryInfo.currency} Desk
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 space-y-4 max-w-3xl w-full mx-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">Connecting to support...</div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-4 px-4 sm:px-6">
            <div className="w-16 h-16 rounded-2xl bg-[#0E1525] flex items-center justify-center border border-slate-800">
              <User className="w-7 h-7 text-slate-400" />
            </div>
            <div className="space-y-1 max-w-xs">
              <p className="text-sm text-white font-semibold">Direct Support Chat</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Hello {userData?.username || 'there'}! Ask any question about {countryInfo.name} deposits, plans, or loans.
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div key={msg.id || idx} className={`flex flex-col ${msg.isAdmin ? 'items-start' : 'items-end'} min-w-0`}>
              <div
                className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed break-words ${
                  msg.isAdmin
                    ? 'bg-[#0E1525] text-slate-200 rounded-tl-none border border-slate-800'
                    : 'bg-blue-600 text-white rounded-tr-none shadow-lg'
                }`}
              >
                {msg.text}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 px-1">
                {msg.timestamp ? format(msg.timestamp.toDate?.() || new Date(msg.timestamp), 'HH:mm') : 'Sending...'}
              </span>
            </div>
          ))
        )}
        <div ref={scrollRef} />
      </div>

      <div className="p-3 sm:p-4 bg-[#0E1525] border-t border-slate-800 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <form
          onSubmit={handleSend}
          className="max-w-3xl mx-auto flex items-center gap-2 bg-[#070B14] border border-slate-800 p-1.5 sm:p-2 rounded-xl focus-within:border-blue-500 transition-colors min-w-0"
        >
          <input
            type="text"
            className="flex-1 min-w-0 bg-transparent px-3 py-2 outline-none text-sm placeholder:text-slate-500 text-white"
            placeholder="Write a message..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center disabled:opacity-40 transition-all shrink-0"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
