export type Environment = 'mock' | 'sandbox' | 'production';
export type * from './trade.js';
export type PreviewTheme = 'dark' | 'light';
export type PreviewState = 'active' | 'loading' | 'empty' | 'error' | 'disabled';
export type ErrorCode = 'AUTHENTICATION_REQUIRED' | 'NOT_FOUND' | 'INVALID_REQUEST' | 'INTERNAL_ERROR';
export interface ApiError {
  error: { code: ErrorCode; message: string; requestId: string };
}

export interface SessionContext {
  userId: string;
  sessionId: string;
}

export interface MonetaryUnit {
  readonly id: string;
  readonly scale: number;
}

export interface Money {
  readonly unit: MonetaryUnit;
  readonly minorUnits: string;
}

function validateUnit(unit: MonetaryUnit): void {
  if (!/^[A-Za-z0-9:_-]{1,80}$/.test(unit.id) || !Number.isInteger(unit.scale) || unit.scale < 0 || unit.scale > 30) {
    throw new RangeError('Invalid monetary unit.');
  }
}

// JSON carries integers as strings so large balances survive serialization exactly.
export function moneyFromMinorUnits(unit: MonetaryUnit, minorUnits: string): Money {
  validateUnit(unit);
  if (!/^(0|[1-9][0-9]{0,77})$/.test(minorUnits)) throw new RangeError('Invalid minor units.');
  return { unit: { id: unit.id, scale: unit.scale }, minorUnits };
}

export function parseMoney(unit: MonetaryUnit, decimal: string): Money {
  validateUnit(unit);
  const parts = /^(0|[1-9][0-9]{0,77})(?:\.([0-9]{1,30}))?$/.exec(decimal);
  const whole = parts?.[1];
  const fraction = parts?.[2] ?? '';
  if (whole === undefined || fraction.length > unit.scale) throw new RangeError('Invalid decimal or currency scale.');
  return moneyFromMinorUnits(unit, (whole + fraction.padEnd(unit.scale, '0')).replace(/^0+(?=\d)/, ''));
}

export const coinSymbols = ['USDT', 'BTC', 'ETH', 'BNB', 'SOL', 'XRP'] as const;
export type Coin = (typeof coinSymbols)[number];

export const sampleRates = [
  { symbol: 'BTC', name: 'Bitcoin', price: '$68,431', change: '+2.34%' },
  { symbol: 'ETH', name: 'Ethereum', price: '$3,276', change: '+1.94%' },
  { symbol: 'BNB', name: 'BNB', price: '$590', change: '+1.54%' },
  { symbol: 'SOL', name: 'Solana', price: '$152', change: '+1.14%' },
  { symbol: 'XRP', name: 'XRP', price: '$0.52', change: '+0.74%' },
] as const satisfies ReadonlyArray<{ symbol: Coin; name: string; price: string; change: string }>;

export const previewHome = {
  dataMode: 'mock',
  initials: 'MO',
  tier: 'Bronze Trader',
  experience: '320 / 1,000 XP',
  volume: '$3,519.03',
  growth: '+12.4%',
  level: 'Level 2',
  rates: sampleRates,
} as const;
