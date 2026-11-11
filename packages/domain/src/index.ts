export type Environment = 'mock' | 'sandbox' | 'production';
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
