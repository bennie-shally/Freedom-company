/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send, User, Phone, Mail, MapPin, Building, CreditCard, Wallet, AlertCircle } from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { formatCurrency, cn } from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';

export const LoanApplicationPage: React.FC = () => {
  const { amount } = useParams();
  const navigate = useNavigate();
  const { userCountry, countryInfo } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    fullName: '',
    phoneNumber: '',
    email: '',
    address: '',
    bankName: '',
    accountNumber: '',
    monthlyIncome: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      setError('You must be signed in to apply.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const loanData = {
        userId: auth.currentUser.uid,
        country: userCountry,
        currency: countryInfo.currency,
        ...formData,
        monthlyIncome: parseFloat(formData.monthlyIncome),
        amountRequested: parseFloat(amount || '0'),
        status: 'processing',
        createdAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, 'loanApplications'), loanData);
      navigate(`/loans/processing/${docRef.id}`);
    } catch (err) {
      console.error(err);
      setError('Failed to submit application. Please verify all fields and try again.');
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6 sm:gap-8 pb-24 pt-4 sm:pt-6 px-3.5 sm:px-6 text-white">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => navigate('/loans')}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors shrink-0"
          aria-label="Back to Loans"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="text-right min-w-0">
          <h1 className="text-lg sm:text-2xl font-display font-bold text-white tracking-tight truncate">Loan Application</h1>
          <p className="text-xs sm:text-sm font-mono font-semibold text-blue-400 tabular-nums truncate">
            {countryInfo.flag} {formatCurrency(parseFloat(amount || '0'), countryInfo.code)}
          </p>
        </div>
      </div>

      <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-4 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white">Applicant Information</h2>
          <p className="text-xs text-slate-400">Ensure your {countryInfo.name} banking and contact information is accurate.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-400 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <InputGroup label="Full Name" name="fullName" value={formData.fullName} onChange={handleInputChange} icon={<User />} placeholder={countryInfo.sampleName} required />
            <InputGroup label="Phone Number" name="phoneNumber" value={formData.phoneNumber} onChange={handleInputChange} icon={<Phone />} placeholder={countryInfo.phonePlaceholder} required />
            <InputGroup label="Email Address" name="email" value={formData.email} onChange={handleInputChange} icon={<Mail />} placeholder={countryInfo.sampleEmail} type="email" required />
            <InputGroup label="Residential Address" name="address" value={formData.address} onChange={handleInputChange} icon={<MapPin />} placeholder={`City, ${countryInfo.name}`} required />

            <div className="pt-4 border-t border-slate-800 space-y-4">
              <h3 className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
                {countryInfo.name} Banking Details
              </h3>
              <InputGroup label="Bank / Payout Channel" name="bankName" value={formData.bankName} onChange={handleInputChange} icon={<Building />} placeholder={countryInfo.loanBankPlaceholder} required />
              <InputGroup label="Account Number / IBAN / Tag" name="accountNumber" value={formData.accountNumber} onChange={handleInputChange} icon={<CreditCard />} placeholder="Account or Wallet identifier" required />
              <InputGroup label={`Monthly Income (${countryInfo.currency})`} name="monthlyIncome" value={formData.monthlyIncome} onChange={handleInputChange} icon={<Wallet />} placeholder={`${countryInfo.defaultMinDeposit * 10}`} type="number" required />
            </div>
          </div>

          <button
            disabled={loading}
            className={cn(
              'w-full py-4 mt-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all',
              loading ? 'bg-slate-800 text-slate-400' : 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20'
            )}
          >
            {loading ? 'Submitting Application...' : <>Submit Application <Send className="w-4 h-4" /></>}
          </button>
        </form>
      </div>
    </div>
  );
};

const InputGroup = ({ label, name, value, onChange, icon, placeholder, type = 'text', required = false }: any) => (
  <div className="space-y-1.5">
    <label className="text-xs font-medium text-slate-400 block">{label}</label>
    <div className="relative group">
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-400 transition-colors">
        {React.cloneElement(icon as React.ReactElement, { className: 'w-4 h-4' })}
      </div>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        className="w-full bg-[#070B14] border border-slate-800 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm font-medium placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
      />
    </div>
  </div>
);
