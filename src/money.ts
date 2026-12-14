import type { Cents } from './ledger';

// Kept to one place so another currency is a one-line change.
const LOCALE = 'en-CA';
const CURRENCY = 'CAD';

const whole = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2 });

/** $20 or $12.50; always positive. */
export const money = (c: Cents): string => (c % 100 === 0 ? whole : exact).format(Math.abs(c) / 100);

/** +$20, −$12.50, $0 */
export const signed = (c: Cents): string => (c > 0 ? '+' : c < 0 ? '−' : '') + money(c);

/** "20", "$12.50", "1,000" -> cents, or null if it isn't a number. */
export function parseMoney(input: string): Cents | null {
  const n = Number.parseFloat(input.replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** Cents -> the plain number to show in an input box. */
export const toInput = (c: Cents): string => (c / 100).toFixed(c % 100 ? 2 : 0);
