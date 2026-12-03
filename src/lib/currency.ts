import type { CurrencyCode } from '../types/travel';

export const USD_TO_INR_RATE = 85;

export function convertUsdToCurrency(amountUsd: number, currency: CurrencyCode): number {
  const safe = Number.isFinite(amountUsd) ? amountUsd : 0;
  if (currency === 'INR') {
    return Math.round(safe * USD_TO_INR_RATE);
  }
  return Math.round(safe);
}

export function convertCurrencyToUsd(amount: number, currency: CurrencyCode): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'INR') {
    return Math.round(safe / USD_TO_INR_RATE);
  }
  return Math.round(safe);
}

export function formatCurrency(amountUsd: number, currency: CurrencyCode): string {
  const value = convertUsdToCurrency(amountUsd, currency);
  if (currency === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(value);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDualCurrency(
  amountUsd: number,
  primaryCurrency: CurrencyCode
): { primary: string; secondary: string } {
  const otherCurrency: CurrencyCode = primaryCurrency === 'INR' ? 'USD' : 'INR';
  return {
    primary: formatCurrency(amountUsd, primaryCurrency),
    secondary: `≈ ${formatCurrency(amountUsd, otherCurrency)} ${otherCurrency}`,
  };
}
