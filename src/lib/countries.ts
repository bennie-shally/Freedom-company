import { CountryAdminConfig, CountryCode, CountryPaymentMethod, SystemSettings } from '../types';

export interface CountryInfo {
  code: CountryCode;
  name: string;
  shortName: string;
  flag: string;
  currency: string;
  symbol: string;
  locale: string;
  marketPair: string;
  baseChartPrice: number;
  chartStep: number;
  defaultPaymentMethods: CountryPaymentMethod[];
  defaultMinDeposit: number;
  defaultMinWithdrawal: number;
  defaultMaxWithdrawal: number;
  defaultWithdrawalFeePercent: number;
  defaultReferralBonus: number;
  defaultMinLoan: number;
  defaultMaxLoan: number;
  loanTiers: { amount: number; interest: string; duration: string; features: string[] }[];
  payoutChannels: string[];
  withdrawPlaceholder: string;
  loanBankPlaceholder: string;
  phonePlaceholder: string;
  sampleName: string;
  sampleEmail: string;
  sampleCities: string[];
  starterPlans: { name: string; minAmount: number; maxAmount: number; profitAmount: number; durationHours: number }[];
}

export const COUNTRIES: Record<CountryCode, CountryInfo> = {
  US: {
    code: 'US',
    name: 'United States',
    shortName: 'USA',
    flag: '🇺🇸',
    currency: 'USD',
    symbol: '$',
    locale: 'en-US',
    marketPair: 'USD / S&P Yield Index',
    baseChartPrice: 5840,
    chartStep: 18,
    defaultPaymentMethods: [
      {
        id: 'us-zelle',
        name: 'Zelle Instant',
        accountName: 'Freedom Capital LLC',
        accountNumber: 'treasury@freedomcapital.us',
        bankOrNetwork: 'Zelle Network',
        instructions: 'Send exact USD amount via Zelle and upload confirmation screenshot.',
        isActive: true,
      },
      {
        id: 'us-wire',
        name: 'ACH / US Bank Wire',
        accountName: 'Freedom Capital Holdings',
        accountNumber: '8492019482',
        bankOrNetwork: 'Chase Bank · Routing 021000021',
        instructions: 'Same-day domestic wire or ACH transfer.',
        isActive: true,
      },
    ],
    defaultMinDeposit: 50,
    defaultMinWithdrawal: 50,
    defaultMaxWithdrawal: 25000,
    defaultWithdrawalFeePercent: 5,
    defaultReferralBonus: 50,
    defaultMinLoan: 1000,
    defaultMaxLoan: 50000,
    loanTiers: [
      { amount: 500, interest: '6.5%', duration: '3-6 Months', features: ['Starter Capital', 'Instant Zelle Release'] },
      { amount: 1500, interest: '4.5%', duration: '6-12 Months', features: ['Low Interest Rate', 'Direct ACH / Zelle'] },
      { amount: 3000, interest: '3.8%', duration: '12-18 Months', features: ['Flexible Terms', 'Zero Hidden Fees'] },
      { amount: 5000, interest: '3.2%', duration: '18-24 Months', features: ['Growth Capital', 'Priority Approval'] },
      { amount: 10000, interest: '3.0%', duration: '24-36 Months', features: ['Portfolio Expansion', 'VIP Underwriting'] },
      { amount: 25000, interest: '2.8%', duration: '36-48 Months', features: ['Executive Tier', 'Dedicated Support'] },
      { amount: 50000, interest: '2.5%', duration: '48-60 Months', features: ['Institutional Cap', 'Freedom Master Tier'] },
    ],
    payoutChannels: ['Zelle', 'Chase ACH', 'CashApp', 'Bank Wire'],
    withdrawPlaceholder: 'Zelle Email/Phone, CashApp $Tag, or US Bank Routing & Account Number',
    loanBankPlaceholder: 'Chase, Bank of America, Wells Fargo, Zelle...',
    phonePlaceholder: '+1 (555) 234-5678',
    sampleName: 'Marcus Vance',
    sampleEmail: 'marcus@example.com',
    sampleCities: ['New York', 'Los Angeles', 'Chicago', 'Miami', 'Austin', 'Seattle'],
    starterPlans: [
      { name: 'USD Starter Core', minAmount: 50, maxAmount: 499, profitAmount: 25, durationHours: 8 },
      { name: 'US Treasury Vault', minAmount: 500, maxAmount: 2499, profitAmount: 275, durationHours: 24 },
      { name: 'Wall Street Growth', minAmount: 2500, maxAmount: 10000, profitAmount: 1500, durationHours: 48 },
      { name: 'Freedom Dollar Elite', minAmount: 10000, maxAmount: 50000, profitAmount: 6500, durationHours: 72 },
    ],
  },
  PH: {
    code: 'PH',
    name: 'Philippines',
    shortName: 'Philippines',
    flag: '🇵🇭',
    currency: 'PHP',
    symbol: '₱',
    locale: 'en-PH',
    marketPair: 'PHP / PSEi Yield Index',
    baseChartPrice: 44260,
    chartStep: 110,
    defaultPaymentMethods: [
      {
        id: 'ph-gcash',
        name: 'GCash',
        accountName: 'Freedom Admin',
        accountNumber: '09123456789',
        bankOrNetwork: 'GCash Express Send',
        instructions: 'Send payment via GCash Express and upload receipt screenshot.',
        isActive: true,
      },
    ],
    defaultMinDeposit: 500,
    defaultMinWithdrawal: 1000,
    defaultMaxWithdrawal: 100000,
    defaultWithdrawalFeePercent: 10,
    defaultReferralBonus: 2000,
    defaultMinLoan: 20000,
    defaultMaxLoan: 1000000,
    loanTiers: [
      { amount: 20000, interest: '10.0%', duration: '3-6 Months', features: ['Starter Capital', 'Super Fast Release'] },
      { amount: 50000, interest: '2.5%', duration: '6-12 Months', features: ['Low Interest Rate', 'Direct to GCash/Bank'] },
      { amount: 70000, interest: '2.8%', duration: '12-24 Months', features: ['Flexible Terms', 'Instant Transfer'] },
      { amount: 100000, interest: '3.0%', duration: '24-36 Months', features: ['Business Capital', 'High Approval Rate'] },
      { amount: 200000, interest: '3.5%', duration: '36-48 Months', features: ['Emergency Funding', 'Premium Support'] },
      { amount: 500000, interest: '4.5%', duration: '60-72 Months', features: ['Diamond Processing', 'Global Priority'] },
      { amount: 1000000, interest: '5.0%', duration: '72-84 Months', features: ['Maximum Corporate Cap', 'Freedom Master Tier'] },
    ],
    payoutChannels: ['GCash', 'Maya', 'BDO', 'BPI'],
    withdrawPlaceholder: 'GCash Name & Mobile Number (or Maya / Local Bank)',
    loanBankPlaceholder: 'GCash, Maya, BDO, BPI...',
    phonePlaceholder: '09123456789',
    sampleName: 'Juan Dela Cruz',
    sampleEmail: 'juan@gmail.com',
    sampleCities: ['Manila', 'Quezon City', 'Cebu City', 'Davao', 'Makati', 'Taguig'],
    starterPlans: [
      { name: 'Starter Core', minAmount: 500, maxAmount: 4999, profitAmount: 250, durationHours: 8 },
      { name: 'Silver Vault', minAmount: 5000, maxAmount: 19999, profitAmount: 2750, durationHours: 24 },
      { name: 'Gold Elite', minAmount: 20000, maxAmount: 100000, profitAmount: 12000, durationHours: 48 },
    ],
  },
  EU: {
    code: 'EU',
    name: 'Europe (Eurozone)',
    shortName: 'Europe',
    flag: '🇪🇺',
    currency: 'EUR',
    symbol: '€',
    locale: 'en-IE',
    marketPair: 'EUR / EuroStoxx Yield',
    baseChartPrice: 4920,
    chartStep: 15,
    defaultPaymentMethods: [
      {
        id: 'eu-sepa',
        name: 'SEPA Instant',
        accountName: 'Freedom Europe GmbH',
        accountNumber: 'DE89 3704 0044 0532 0130 00',
        bankOrNetwork: 'BIC: COBADEFFXXX · Commerzbank',
        instructions: 'Send SEPA Instant EUR transfer and attach confirmation.',
        isActive: true,
      },
      {
        id: 'eu-revolut',
        name: 'Revolut EU',
        accountName: 'Freedom Europe',
        accountNumber: '@freedomeu',
        bankOrNetwork: 'Revolut Instant',
        instructions: 'Zero-fee instant EUR transfer.',
        isActive: true,
      },
    ],
    defaultMinDeposit: 50,
    defaultMinWithdrawal: 50,
    defaultMaxWithdrawal: 25000,
    defaultWithdrawalFeePercent: 5,
    defaultReferralBonus: 45,
    defaultMinLoan: 1000,
    defaultMaxLoan: 50000,
    loanTiers: [
      { amount: 500, interest: '6.0%', duration: '3-6 Months', features: ['Starter Euro Capital', 'Instant SEPA Release'] },
      { amount: 1500, interest: '4.2%', duration: '6-12 Months', features: ['Low APR', 'Direct to IBAN / Revolut'] },
      { amount: 5000, interest: '3.4%', duration: '12-24 Months', features: ['Flexible EU Terms', 'Zero Hidden Fees'] },
      { amount: 15000, interest: '3.0%', duration: '24-36 Months', features: ['Portfolio Expansion', 'Priority Processing'] },
      { amount: 50000, interest: '2.5%', duration: '48-60 Months', features: ['Institutional Cap', 'Freedom Euro Elite'] },
    ],
    payoutChannels: ['SEPA Instant', 'Revolut', 'N26', 'Wise'],
    withdrawPlaceholder: 'IBAN, BIC/SWIFT, or Revolut @Tag',
    loanBankPlaceholder: 'Revolut, N26, Deutsche Bank, Santander...',
    phonePlaceholder: '+49 170 1234567',
    sampleName: 'Lukas Weber',
    sampleEmail: 'lukas@example.eu',
    sampleCities: ['Berlin', 'Paris', 'Madrid', 'Amsterdam', 'Milan', 'Dublin'],
    starterPlans: [
      { name: 'Euro Starter', minAmount: 50, maxAmount: 499, profitAmount: 25, durationHours: 8 },
      { name: 'Frankfurt Vault', minAmount: 500, maxAmount: 2499, profitAmount: 270, durationHours: 24 },
      { name: 'EuroStoxx Prime', minAmount: 2500, maxAmount: 15000, profitAmount: 1500, durationHours: 48 },
    ],
  },
  GB: {
    code: 'GB',
    name: 'United Kingdom',
    shortName: 'UK',
    flag: '🇬🇧',
    currency: 'GBP',
    symbol: '£',
    locale: 'en-GB',
    marketPair: 'GBP / FTSE Yield',
    baseChartPrice: 8190,
    chartStep: 22,
    defaultPaymentMethods: [
      {
        id: 'gb-fps',
        name: 'Faster Payments',
        accountName: 'Freedom UK Ltd',
        accountNumber: '82940125',
        bankOrNetwork: 'Sort Code: 04-00-75 · Monzo Business',
        instructions: 'Use your registered email or full name as payment reference.',
        isActive: true,
      },
    ],
    defaultMinDeposit: 50,
    defaultMinWithdrawal: 50,
    defaultMaxWithdrawal: 20000,
    defaultWithdrawalFeePercent: 5,
    defaultReferralBonus: 40,
    defaultMinLoan: 1000,
    defaultMaxLoan: 40000,
    loanTiers: [
      { amount: 500, interest: '6.0%', duration: '3-6 Months', features: ['Starter Sterling', 'Faster Payments'] },
      { amount: 2000, interest: '4.0%', duration: '6-12 Months', features: ['Direct to UK Bank', 'No Hidden Fees'] },
      { amount: 5000, interest: '3.2%', duration: '12-24 Months', features: ['Flexible Terms', 'Priority Support'] },
      { amount: 15000, interest: '2.8%', duration: '24-36 Months', features: ['VIP Processing', 'London Desk'] },
      { amount: 40000, interest: '2.4%', duration: '36-48 Months', features: ['Executive Tier', 'Freedom UK Master'] },
    ],
    payoutChannels: ['Faster Payments', 'Monzo', 'Revolut UK', 'Barclays'],
    withdrawPlaceholder: 'Account Holder Name, Sort Code (XX-XX-XX), Account Number',
    loanBankPlaceholder: 'Monzo, Barclays, HSBC, Lloyds...',
    phonePlaceholder: '+44 7700 900123',
    sampleName: 'Oliver Bennett',
    sampleEmail: 'oliver@example.co.uk',
    sampleCities: ['London', 'Manchester', 'Edinburgh', 'Birmingham'],
    starterPlans: [
      { name: 'Sterling Core', minAmount: 50, maxAmount: 499, profitAmount: 25, durationHours: 8 },
      { name: 'London Yield', minAmount: 500, maxAmount: 2999, profitAmount: 280, durationHours: 24 },
      { name: 'Mayfair Institutional', minAmount: 3000, maxAmount: 20000, profitAmount: 1800, durationHours: 48 },
    ],
  },
  CA: {
    code: 'CA',
    name: 'Canada',
    shortName: 'Canada',
    flag: '🇨🇦',
    currency: 'CAD',
    symbol: 'CA$',
    locale: 'en-CA',
    marketPair: 'CAD / TSX Yield',
    baseChartPrice: 24300,
    chartStep: 65,
    defaultPaymentMethods: [
      {
        id: 'ca-interac',
        name: 'Interac e-Transfer',
        accountName: 'Freedom Canada Inc',
        accountNumber: 'deposits@freedomcanada.ca',
        bankOrNetwork: 'Autodeposit Enabled',
        instructions: 'Send Interac e-Transfer and upload confirmation receipt.',
        isActive: true,
      },
    ],
    defaultMinDeposit: 50,
    defaultMinWithdrawal: 50,
    defaultMaxWithdrawal: 30000,
    defaultWithdrawalFeePercent: 5,
    defaultReferralBonus: 60,
    defaultMinLoan: 1000,
    defaultMaxLoan: 50000,
    loanTiers: [
      { amount: 500, interest: '6.5%', duration: '3-6 Months', features: ['Starter CAD', 'Interac Release'] },
      { amount: 2500, interest: '4.2%', duration: '6-12 Months', features: ['Direct to Canadian Bank', 'Fast Review'] },
      { amount: 10000, interest: '3.2%', duration: '12-24 Months', features: ['Growth Capital', 'VIP Processing'] },
      { amount: 50000, interest: '2.6%', duration: '36-48 Months', features: ['Maximum Tier', 'Freedom Canada Elite'] },
    ],
    payoutChannels: ['Interac e-Transfer', 'RBC', 'TD Bank', 'Wealthsimple'],
    withdrawPlaceholder: 'Interac e-Transfer Email or Canadian Bank Details',
    loanBankPlaceholder: 'RBC, TD Canada Trust, Scotiabank, EQ Bank...',
    phonePlaceholder: '+1 (416) 555-0192',
    sampleName: 'Liam Tremblay',
    sampleEmail: 'liam@example.ca',
    sampleCities: ['Toronto', 'Vancouver', 'Montreal', 'Calgary'],
    starterPlans: [
      { name: 'Maple Starter', minAmount: 50, maxAmount: 499, profitAmount: 25, durationHours: 8 },
      { name: 'Toronto Vault', minAmount: 500, maxAmount: 4999, profitAmount: 275, durationHours: 24 },
      { name: 'TSX Prime', minAmount: 5000, maxAmount: 25000, profitAmount: 3000, durationHours: 48 },
    ],
  },
  AU: {
    code: 'AU',
    name: 'Australia',
    shortName: 'Australia',
    flag: '🇦🇺',
    currency: 'AUD',
    symbol: 'A$',
    locale: 'en-AU',
    marketPair: 'AUD / ASX Yield',
    baseChartPrice: 8320,
    chartStep: 25,
    defaultPaymentMethods: [
      {
        id: 'au-payid',
        name: 'PayID / Osko',
        accountName: 'Freedom Australia Pty',
        accountNumber: 'pay@freedomau.com.au',
        bankOrNetwork: 'PayID Instant',
        instructions: 'Send via PayID Osko and attach confirmation receipt.',
        isActive: true,
      },
    ],
    defaultMinDeposit: 50,
    defaultMinWithdrawal: 50,
    defaultMaxWithdrawal: 30000,
    defaultWithdrawalFeePercent: 5,
    defaultReferralBonus: 60,
    defaultMinLoan: 1000,
    defaultMaxLoan: 50000,
    loanTiers: [
      { amount: 500, interest: '6.5%', duration: '3-6 Months', features: ['Starter AUD', 'Instant PayID'] },
      { amount: 2500, interest: '4.2%', duration: '6-12 Months', features: ['Osko Transfer', 'Zero Hidden Fees'] },
      { amount: 10000, interest: '3.2%', duration: '12-24 Months', features: ['Portfolio Expansion', 'Priority Support'] },
      { amount: 50000, interest: '2.6%', duration: '36-48 Months', features: ['Institutional Cap', 'Freedom AU Elite'] },
    ],
    payoutChannels: ['PayID / Osko', 'CommBank', 'ANZ', 'Westpac'],
    withdrawPlaceholder: 'PayID (Email/Mobile) or BSB & Account Number',
    loanBankPlaceholder: 'CommBank, NAB, ANZ, Westpac...',
    phonePlaceholder: '+61 412 345 678',
    sampleName: 'Chloe Mitchell',
    sampleEmail: 'chloe@example.com.au',
    sampleCities: ['Sydney', 'Melbourne', 'Brisbane', 'Perth'],
    starterPlans: [
      { name: 'Sydney Core', minAmount: 50, maxAmount: 499, profitAmount: 25, durationHours: 8 },
      { name: 'ASX Growth Vault', minAmount: 500, maxAmount: 4999, profitAmount: 275, durationHours: 24 },
      { name: 'Pacific Elite', minAmount: 5000, maxAmount: 25000, profitAmount: 3000, durationHours: 48 },
    ],
  },
  NG: {
    code: 'NG',
    name: 'Nigeria',
    shortName: 'Nigeria',
    flag: '🇳🇬',
    currency: 'NGN',
    symbol: '₦',
    locale: 'en-NG',
    marketPair: 'NGN / NGX Yield',
    baseChartPrice: 98500,
    chartStep: 280,
    defaultPaymentMethods: [
      {
        id: 'ng-bank',
        name: 'Bank Transfer / OPay',
        accountName: 'Freedom Global NG Ltd',
        accountNumber: '8102938475',
        bankOrNetwork: 'OPay Digital Bank',
        instructions: 'Transfer NGN amount and upload receipt screenshot.',
        isActive: true,
      },
    ],
    defaultMinDeposit: 5000,
    defaultMinWithdrawal: 5000,
    defaultMaxWithdrawal: 2000000,
    defaultWithdrawalFeePercent: 5,
    defaultReferralBonus: 5000,
    defaultMinLoan: 50000,
    defaultMaxLoan: 5000000,
    loanTiers: [
      { amount: 50000, interest: '8.0%', duration: '3-6 Months', features: ['Starter NGN', 'Fast Bank Release'] },
      { amount: 150000, interest: '4.5%', duration: '6-12 Months', features: ['Direct to OPay/Bank', 'Low Interest'] },
      { amount: 500000, interest: '3.5%', duration: '12-24 Months', features: ['Business Capital', 'Priority Review'] },
      { amount: 2000000, interest: '3.0%', duration: '24-36 Months', features: ['Executive Tier', 'VIP Processing'] },
      { amount: 5000000, interest: '2.5%', duration: '36-48 Months', features: ['Corporate Cap', 'Freedom NG Master'] },
    ],
    payoutChannels: ['OPay', 'PalmPay', 'GTBank', 'Access Bank'],
    withdrawPlaceholder: 'Bank Name, 10-Digit Account Number & Account Name',
    loanBankPlaceholder: 'GTBank, Zenith, OPay, Access Bank...',
    phonePlaceholder: '+234 803 123 4567',
    sampleName: 'Chinedu Okafor',
    sampleEmail: 'chinedu@example.ng',
    sampleCities: ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan'],
    starterPlans: [
      { name: 'Naira Starter', minAmount: 5000, maxAmount: 49999, profitAmount: 2500, durationHours: 8 },
      { name: 'Lagos Growth', minAmount: 50000, maxAmount: 249999, profitAmount: 27500, durationHours: 24 },
      { name: 'NGX Sovereign', minAmount: 250000, maxAmount: 2000000, profitAmount: 150000, durationHours: 48 },
    ],
  },
  AE: {
    code: 'AE',
    name: 'United Arab Emirates',
    shortName: 'UAE',
    flag: '🇦🇪',
    currency: 'AED',
    symbol: 'AED',
    locale: 'en-AE',
    marketPair: 'AED / DFM Yield',
    baseChartPrice: 4650,
    chartStep: 14,
    defaultPaymentMethods: [
      {
        id: 'ae-bank',
        name: 'UAE Bank / IBAN',
        accountName: 'Freedom DIFC Investments',
        accountNumber: 'AE07 0331 2345 6789 0123 456',
        bankOrNetwork: 'Emirates NBD',
        instructions: 'Send local AED transfer and attach receipt.',
        isActive: true,
      },
    ],
    defaultMinDeposit: 200,
    defaultMinWithdrawal: 200,
    defaultMaxWithdrawal: 100000,
    defaultWithdrawalFeePercent: 5,
    defaultReferralBonus: 150,
    defaultMinLoan: 5000,
    defaultMaxLoan: 200000,
    loanTiers: [
      { amount: 2000, interest: '5.5%', duration: '3-6 Months', features: ['Starter AED', 'Fast IBAN Release'] },
      { amount: 10000, interest: '3.8%', duration: '6-12 Months', features: ['Direct to UAE Bank', 'No Hidden Fees'] },
      { amount: 50000, interest: '3.0%', duration: '12-24 Months', features: ['Executive Capital', 'DIFC Priority'] },
      { amount: 200000, interest: '2.4%', duration: '36-48 Months', features: ['Private Wealth Tier', 'Freedom UAE Elite'] },
    ],
    payoutChannels: ['Emirates NBD', 'ADCB', 'FAB', 'Wio Bank'],
    withdrawPlaceholder: 'UAE IBAN & Account Holder Name',
    loanBankPlaceholder: 'Emirates NBD, ADCB, FAB, Wio Bank...',
    phonePlaceholder: '+971 50 123 4567',
    sampleName: 'Tariq Al Mansoor',
    sampleEmail: 'tariq@example.ae',
    sampleCities: ['Dubai', 'Abu Dhabi', 'Sharjah'],
    starterPlans: [
      { name: 'Dubai Starter', minAmount: 200, maxAmount: 1999, profitAmount: 100, durationHours: 8 },
      { name: 'Emirates Vault', minAmount: 2000, maxAmount: 19999, profitAmount: 1100, durationHours: 24 },
      { name: 'DIFC Sovereign', minAmount: 20000, maxAmount: 100000, profitAmount: 12000, durationHours: 48 },
    ],
  },
};

export const COUNTRY_LIST: CountryInfo[] = [
  COUNTRIES.US,
  COUNTRIES.PH,
  COUNTRIES.EU,
  COUNTRIES.GB,
  COUNTRIES.CA,
  COUNTRIES.AU,
  COUNTRIES.NG,
  COUNTRIES.AE,
];

export const CURRENCY_TO_COUNTRY: Record<string, CountryCode> = {
  USD: 'US',
  PHP: 'PH',
  EUR: 'EU',
  GBP: 'GB',
  CAD: 'CA',
  AUD: 'AU',
  NGN: 'NG',
  AED: 'AE',
};

export function getCountryInfo(countryOrCurrency?: string | null): CountryInfo {
  if (!countryOrCurrency) return COUNTRIES.PH; // Legacy users without country default to PH
  const upper = countryOrCurrency.toUpperCase();
  if (upper in COUNTRIES) {
    return COUNTRIES[upper as CountryCode];
  }
  if (upper in CURRENCY_TO_COUNTRY) {
    return COUNTRIES[CURRENCY_TO_COUNTRY[upper]];
  }
  return COUNTRIES.PH;
}

export function getCountryConfig(countryCode: CountryCode, settings?: SystemSettings | null): CountryAdminConfig {
  const info = COUNTRIES[countryCode] || COUNTRIES.PH;
  const saved = settings?.countryConfigs?.[countryCode];

  if (saved) {
    return {
      paymentMethods: saved.paymentMethods?.length ? saved.paymentMethods : info.defaultPaymentMethods,
      minDeposit: saved.minDeposit ?? info.defaultMinDeposit,
      minWithdrawal: saved.minWithdrawal ?? info.defaultMinWithdrawal,
      maxWithdrawal: saved.maxWithdrawal ?? info.defaultMaxWithdrawal,
      withdrawalFeePercent: saved.withdrawalFeePercent ?? info.defaultWithdrawalFeePercent,
      referralBonus: saved.referralBonus ?? info.defaultReferralBonus,
      minLoan: saved.minLoan ?? info.defaultMinLoan,
      maxLoan: saved.maxLoan ?? info.defaultMaxLoan,
    };
  }

  // Backward compatibility for Philippines using top-level legacy settings/global fields
  if (countryCode === 'PH' && settings) {
    const legacyMethods: CountryPaymentMethod[] =
      settings.gcashName || settings.gcashNumber
        ? [
            {
              id: 'ph-gcash',
              name: 'GCash',
              accountName: settings.gcashName || 'Freedom Admin',
              accountNumber: settings.gcashNumber || '09123456789',
              bankOrNetwork: 'GCash Express Send',
              instructions: 'Send payment via GCash Express and upload receipt screenshot.',
              isActive: true,
            },
          ]
        : info.defaultPaymentMethods;

    return {
      paymentMethods: legacyMethods,
      minDeposit: info.defaultMinDeposit,
      minWithdrawal: settings.minWithdrawal || info.defaultMinWithdrawal,
      maxWithdrawal: settings.maxWithdrawal || info.defaultMaxWithdrawal,
      withdrawalFeePercent: settings.withdrawalFeePercent ?? info.defaultWithdrawalFeePercent,
      referralBonus: settings.referralBonus ?? info.defaultReferralBonus,
      minLoan: info.defaultMinLoan,
      maxLoan: info.defaultMaxLoan,
    };
  }

  return {
    paymentMethods: info.defaultPaymentMethods,
    minDeposit: info.defaultMinDeposit,
    minWithdrawal: info.defaultMinWithdrawal,
    maxWithdrawal: info.defaultMaxWithdrawal,
    withdrawalFeePercent: info.defaultWithdrawalFeePercent,
    referralBonus: info.defaultReferralBonus,
    minLoan: info.defaultMinLoan,
    maxLoan: info.defaultMaxLoan,
  };
}

export interface GlobalLiveTx {
  id: string;
  name: string;
  countryCode: CountryCode;
  countryFlag: string;
  countryName: string;
  city: string;
  currency: string;
  action: 'Deposit' | 'Withdrawal' | 'Investment';
  channel: string;
  amount: number;
  planName?: string;
}

const LIVE_POOLS: Record<'US' | 'PH' | 'EU', { names: string[]; cities: string[]; channels: string[]; depositAmounts: number[]; withdrawAmounts: number[]; investAmounts: number[]; plans: string[] }> = {
  US: {
    names: ['Marcus V.', 'Sophia R.', 'Ethan B.', 'Olivia K.', 'Liam D.', 'Hannah W.', 'Noah C.', 'Ava M.'],
    cities: ['New York, USA', 'Austin, USA', 'Miami, USA', 'Chicago, USA', 'Seattle, USA', 'Boston, USA'],
    channels: ['Zelle', 'Chase ACH', 'Bank Wire', 'CashApp'],
    depositAmounts: [250, 500, 1200, 2500, 5000, 8500, 12000],
    withdrawAmounts: [420, 980, 1650, 3400, 6200, 9500],
    investAmounts: [500, 1000, 2500, 5000, 10000],
    plans: ['USD Starter Core', 'US Treasury Vault', 'Wall Street Growth'],
  },
  PH: {
    names: ['Juan D.', 'Maria S.', 'Paolo M.', 'Kristell R.', 'Angelo T.', 'Grace L.', 'Carlo P.', 'Liza V.'],
    cities: ['Manila, PH', 'Makati, PH', 'Cebu City, PH', 'Davao, PH', 'Taguig, PH', 'Quezon City, PH'],
    channels: ['GCash', 'Maya', 'BDO', 'BPI'],
    depositAmounts: [1500, 3000, 5000, 10000, 15000, 25000, 50000],
    withdrawAmounts: [2500, 4800, 8500, 14000, 22000, 38000],
    investAmounts: [2000, 5000, 10000, 20000, 50000],
    plans: ['Starter Core', 'Silver Vault', 'Gold Elite'],
  },
  EU: {
    names: ['Lukas W.', 'Camille L.', 'Matteo B.', 'Elena K.', 'Sven H.', 'Clara M.', 'Henrik N.', 'Sofia G.'],
    cities: ['Berlin, DE', 'Paris, FR', 'Amsterdam, NL', 'Madrid, ES', 'Milan, IT', 'Dublin, IE'],
    channels: ['SEPA Instant', 'Revolut', 'N26', 'Wise'],
    depositAmounts: [300, 650, 1100, 2200, 4500, 7800],
    withdrawAmounts: [380, 890, 1540, 2900, 5400, 8200],
    investAmounts: [500, 1200, 2500, 5000, 9000],
    plans: ['Euro Starter', 'Frankfurt Vault', 'EuroStoxx Prime'],
  },
};

export function generateGlobalLiveTx(forcedRegion?: 'US' | 'PH' | 'EU'): GlobalLiveTx {
  const regions: Array<'US' | 'PH' | 'EU'> = ['US', 'PH', 'EU'];
  const region = forcedRegion || regions[Math.floor(Math.random() * regions.length)];
  const pool = LIVE_POOLS[region];
  const info = COUNTRIES[region];

  const actions: Array<'Deposit' | 'Withdrawal' | 'Investment'> = ['Deposit', 'Withdrawal', 'Investment'];
  const action = actions[Math.floor(Math.random() * actions.length)];
  const name = pool.names[Math.floor(Math.random() * pool.names.length)];
  const city = pool.cities[Math.floor(Math.random() * pool.cities.length)];
  const channel = pool.channels[Math.floor(Math.random() * pool.channels.length)];

  let amount = 0;
  let planName: string | undefined;
  if (action === 'Deposit') {
    amount = pool.depositAmounts[Math.floor(Math.random() * pool.depositAmounts.length)];
  } else if (action === 'Withdrawal') {
    amount = pool.withdrawAmounts[Math.floor(Math.random() * pool.withdrawAmounts.length)];
  } else {
    amount = pool.investAmounts[Math.floor(Math.random() * pool.investAmounts.length)];
    planName = pool.plans[Math.floor(Math.random() * pool.plans.length)];
  }

  return {
    id: Math.random().toString(36).substring(2, 9),
    name,
    countryCode: region,
    countryFlag: info.flag,
    countryName: info.shortName,
    city,
    currency: info.currency,
    action,
    channel,
    amount,
    planName,
  };
}
