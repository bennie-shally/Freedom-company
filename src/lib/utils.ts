import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getCountryInfo } from './countries';

export function generateReferralCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, countryOrCurrency?: string | null) {
  const value = isNaN(amount) || amount === undefined || amount === null ? 0 : amount;
  const info = getCountryInfo(countryOrCurrency);
  return new Intl.NumberFormat(info.locale, {
    style: 'currency',
    currency: info.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function getCurrencySymbol(countryOrCurrency?: string | null) {
  return getCountryInfo(countryOrCurrency).symbol;
}
