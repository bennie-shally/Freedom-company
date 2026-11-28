/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CountryCode = 'US' | 'PH' | 'EU' | 'GB' | 'CA' | 'AU' | 'NG' | 'AE';

export interface CountryPaymentMethod {
  id: string;
  name: string;
  accountName: string;
  accountNumber: string;
  bankOrNetwork?: string;
  instructions?: string;
  isActive: boolean;
}

export interface CountryAdminConfig {
  paymentMethods: CountryPaymentMethod[];
  minDeposit: number;
  minWithdrawal: number;
  maxWithdrawal: number;
  withdrawalFeePercent: number;
  referralBonus: number;
  minLoan: number;
  maxLoan: number;
}

export interface UserData {
  uid: string;
  username: string;
  email: string;
  country?: CountryCode;
  currency?: string;
  balance: number;
  totalEarnings: number;
  referralCode: string;
  referredBy?: string;
  referredByUid?: string | null;
  role: 'user' | 'admin';
  createdAt: any;
}

export interface Investment {
  id: string;
  userId: string;
  planName: string;
  country?: CountryCode | 'ALL';
  currency?: string;
  amount: number;
  profit: number;
  totalReturn: number;
  startedAt: any;
  endsAt: any;
  status: 'running' | 'completed';
}

export interface Deposit {
  id: string;
  userId: string;
  username: string;
  country?: CountryCode;
  currency?: string;
  paymentMethod?: string;
  amount: number;
  proofUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: any;
  reviewedAt?: any;
}

export interface Withdrawal {
  id: string;
  userId: string;
  username: string;
  country?: CountryCode;
  currency?: string;
  amount: number;
  fee: number;
  netAmount: number;
  bankDetails: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: any;
}

export interface SystemSettings {
  gcashName: string;
  gcashNumber: string;
  withdrawalFeePercent: number;
  minWithdrawal: number;
  maxWithdrawal: number;
  referralBonus: number;
  whatsappAdmin: string;
  whatsappGroup: string;
  countryConfigs?: Partial<Record<CountryCode, CountryAdminConfig>>;
}

export interface InvestmentPlan {
  id: string;
  name: string;
  country?: CountryCode | 'ALL';
  currency?: string;
  minAmount: number;
  maxAmount: number;
  profitAmount: number;
  durationHours?: number;
  durationDays?: number;
  description?: string;
  createdAt?: any;
}

export interface LoanApplication {
  id: string;
  userId: string;
  country?: CountryCode;
  currency?: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  address: string;
  bankName: string;
  accountNumber: string;
  monthlyIncome: number;
  amountRequested: number;
  status: 'pending' | 'approved' | 'rejected' | 'processing';
  createdAt: any;
}
