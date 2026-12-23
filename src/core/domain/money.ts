import type { Money } from './types';
export const soles = (s: number): Money => ({ amount: Math.round(s * 100), currency: 'PEN' });
export const formatMoney = (m: Money) =>
  'S/ ' + (m.amount / 100).toLocaleString('en-US', { minimumFractionDigits: m.amount % 100 ? 2 : 0, maximumFractionDigits: 2 });
/** Precio con un descuento en % (20 = 20 %), redondeado al céntimo */
export const lessPercent = (m: Money, pct: number): Money => ({ amount: Math.round(m.amount * (100 - pct) / 100), currency: m.currency });
export const times = (m: Money, k: number): Money => ({ amount: m.amount * k, currency: m.currency });
