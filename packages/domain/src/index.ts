export type Environment = 'mock' | 'sandbox' | 'production';
export type * from './trade.js';
export type * from './registration.js';
export type * from './kyc.js';
export type * from './home.js';
export type * from './rates.js';
export type * from './banks.js';
export type * from './buy.js';
export type * from './funding.js';
export type * from './received.js';
export type * from './rewards.js';
export type * from './profile.js';
// Module 15 is deliberately fixture-only until Bridle's reward owner approves
// the production rules. These values are visual prototypes, not entitlement
// terms, balances, or instructions to award XP.
export const rewardFixture = {
  dataMode: 'fixture' as const,
  rulesVersion: 'sandbox-v1-2026-11-28',
  tier: 'Bronze Trader', level: 'Level 2', experience: 320, nextTierExperience: 1000,
  progress: [
    { label: 'First Trade', value: 'Done', complete: true },
    { label: '$1K Volume', value: '320', complete: false },
    { label: '5 Day Streak', value: '0 days', complete: false },
    { label: '10 Trades', value: '1 trade', complete: false },
  ],
  missions: [
    { id: 'make-first-trade', title: 'Make 1 trade', xp: 50, state: 'done', action: 'none' },
    { id: 'trade-100', title: 'Trade $100 or more', xp: 100, state: 'done', action: 'none' },
    { id: 'complete-kyc', title: 'Complete KYC', xp: 200, state: 'pending', action: 'verify_identity' },
    { id: 'add-bank-account', title: 'Add a bank account', xp: 100, state: 'available', action: 'add_bank_account' },
  ],
  achievements: [
    { id: 'first-trade', title: 'First Trade', detail: 'Achievement unlocked', state: 'unlocked' },
    { id: 'volume-1k', title: '$1K Volume', detail: 'Locked achievement', state: 'locked' },
    { id: 'streak-5', title: '5 Day Streak', detail: 'Achievement unlocked', state: 'unlocked' },
    { id: 'trades-10', title: '10 Trades', detail: 'Locked achievement', state: 'locked' },
  ],
} as const;
export const rewardPolicy = {
  version: 'sandbox-v1-2026-11-28',
  ownerRole: 'Rewards Operations Lead',
  resetTimezone: 'UTC',
  tiers: [
    { name: 'Bronze Trader', minimumXp: 0 },
    { name: 'Silver Trader', minimumXp: 1000 },
    { name: 'Gold Trader', minimumXp: 3000 },
    { name: 'Platinum Trader', minimumXp: 7500 },
  ],
  rules: {
    firstCompletedTrade: { xp: 50, cadence: 'once' },
    identityVerified: { xp: 200, cadence: 'once' },
    firstBankAccount: { xp: 100, cadence: 'once' },
    volumeOneThousandUsd: { xp: 150, cadence: 'once' },
    tenCompletedTrades: { xp: 200, cadence: 'once' },
    fiveDayStreak: { xp: 100, cadence: 'once' },
    dailyCompletedTrade: { xp: 25, cadence: 'daily' },
    dailyVolumeOneHundredUsd: { xp: 50, cadence: 'daily' },
  },
  lateEventWindowHours: 72,
  monetaryValue: false,
} as const;
// Versioned informational calculator policy, separate from executable pricing.
export const calculatorPolicy={version:'calculator-2026-11-20',rounding:'truncate_receive',maxWholeDigits:30,maxInputFractionDigits:18,
  refreshMs:300000,cryptoStaleMs:600000,cryptoExpireMs:3600000,fiatStaleMs:129600000,fiatExpireMs:604800000} as const;
import type { VerificationState,VerificationMode,TradeEligibility,VerificationStartRestriction } from './kyc.js';
export type PreviewTheme = 'dark' | 'light';
export type PreviewState = 'active' | 'loading' | 'empty' | 'error' | 'disabled';
export type ErrorCode = 'AUTHENTICATION_REQUIRED' | 'NOT_FOUND' | 'INVALID_REQUEST' | 'INTERNAL_ERROR';
export interface ApiError {
  error: { code: ErrorCode; message: string; requestId: string };
}

export interface SessionContext {
  userId: string;
  sessionId: string;
  fullName?: string;
  emailVerified?: boolean;
  kycStatus?: import('./kyc.js').VerificationState;
}

export function signupValidation(input: { fullName: string; email: string; password: string }): Partial<Record<'fullName' | 'email' | 'password', string>> {
  const errors: Partial<Record<'fullName' | 'email' | 'password', string>> = {};
  if (!input.fullName.trim() || input.fullName.includes('\0')) errors.fullName = 'Enter your full name.';
  else if (input.fullName.trim().length > 100) errors.fullName = 'Use no more than 100 characters.';
  if (!input.email.trim()) errors.email = 'Enter your email address.';
  else if (input.email.trim().length > 254 || input.email.includes('\0') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) errors.email = 'Enter a valid email address.';
  if (!input.password) errors.password = 'Create a password.';
  else if (Array.from(input.password).length < 8) errors.password = 'Use at least 8 characters.';
  else if (input.password.length > 128) errors.password = 'Use no more than 128 characters.';
  return errors;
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
export type * from './authentication.js';

export function loginValidation(input:{email:string;password:string}) {
  const errors:Partial<Record<'email'|'password',string>>={};
  if(!input.email.trim())errors.email='Enter your email address.';
  else if(input.email.length>254||input.email.includes('\0')||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()))errors.email='Enter a valid email address.';
  if(!input.password)errors.password='Enter your password.';
  else if(input.password.length>128)errors.password='Use no more than 128 characters.';
  return errors;
}
export function resetPasswordValidation(password:string,confirmation:string) {
  const errors:Partial<Record<'password'|'confirmation',string>>={};
  if(Array.from(password).length<8)errors.password='Use at least 8 characters.';
  else if(password.length>128)errors.password='Use no more than 128 characters.';
  if(password!==confirmation)errors.confirmation='Your passwords don’t match.';
  return errors;
}

export const tradeActions=['quote_acceptance','funding','deposit','payout'] as const;
export const approvedKycPolicy={version:'0.1-approved-2026-11-19',minimumAge:18,submissionLimit:3,submissionWindowMs:86400000,
  sessionLimit:5,sessionWindowMs:3600000,sessionCooldownMs:60000} as const;
export function verificationStartRestriction(attempts:ReadonlyArray<{issuedAt:number;submittedAt?:number}>,now:number):VerificationStartRestriction|undefined {
  const policy=approvedKycPolicy,restrictions:Array<{reason:VerificationStartRestriction['reason'];at:number}>=[];
  const issued=attempts.map(a=>a.issuedAt).filter(at=>at>now-policy.sessionWindowMs).sort((a,b)=>a-b);
  const submitted=attempts.flatMap(a=>a.submittedAt===undefined?[]:[a.submittedAt]).filter(at=>at>now-policy.submissionWindowMs).sort((a,b)=>a-b);
  if(submitted.length>=policy.submissionLimit)restrictions.push({reason:'submission_limit',at:submitted[submitted.length-policy.submissionLimit]!+policy.submissionWindowMs});
  if(issued.length>=policy.sessionLimit)restrictions.push({reason:'session_limit',at:issued[issued.length-policy.sessionLimit]!+policy.sessionWindowMs});
  const latest=issued.at(-1);if(latest!==undefined&&latest+policy.sessionCooldownMs>now)restrictions.push({reason:'session_cooldown',at:latest+policy.sessionCooldownMs});
  const blocked=restrictions.sort((a,b)=>b.at-a.at)[0];
  return blocked?{reason:blocked.reason,retryAt:new Date(blocked.at).toISOString()}:undefined;
}
// Keep runtime domain exports in this entry point, matching the existing Metro
// workspace contract; .js cross-file references here are type-only.
export function verificationEligibility(state:VerificationState,mode:VerificationMode,testPolicy:boolean):TradeEligibility {
  const reason=state==='verified'?(mode==='mock'&&testPolicy?'eligible':'policy_pending'):
    state==='pending'||state==='started'?'verification_pending':state==='needs_action'?'needs_action':
      state==='rejected'?'rejected':state==='unavailable'?'provider_unavailable':'verification_required';
  return {allowed:reason==='eligible',reason,mode};
}
export function canApplyVerificationEvent(current:VerificationState,next:VerificationState):boolean {
  return (current==='started'||current==='pending')&&['pending','verified','needs_action','rejected'].includes(next);
}

// Decimal string arithmetic: no binary floating point or early price rounding.
// These bounds protect input size, not executable trade limits (still pending).
export function decimalParts(value:string):{integer:bigint;scale:number} {
  if(!/^(0|[1-9][0-9]{0,59})(?:\.[0-9]{1,36})?$/.test(value))throw RangeError('Enter a plain positive decimal.');
  const [whole,fraction='']=value.split('.');return {integer:BigInt(whole!+fraction),scale:fraction.length};
}
export function decimalString(integer:bigint,scale:number):string {
  const padded=integer.toString().padStart(scale+1,'0');
  return scale?(padded.slice(0,-scale)+'.'+padded.slice(-scale)).replace(/\.?0+$/,''):padded;
}
export function multiplyDecimal(left:string,right:string):string {
  const a=decimalParts(left),b=decimalParts(right);return decimalString(a.integer*b.integer,a.scale+b.scale);
}
export function estimateAmount(amount:string,price:string,side:'buy'|'sell',inputScale:number,outputScale:number):string {
  if(!/^(0|[1-9][0-9]{0,29})(?:\.[0-9]{1,18})?$/.test(amount))throw RangeError('Enter a plain decimal with at most 30 whole digits.');
  const a=decimalParts(amount),p=decimalParts(price);
  if(a.scale>inputScale||p.integer===0n||!Number.isInteger(outputScale)||outputScale<0||outputScale>18)throw RangeError('Check the amount precision.');
  // Provisional indicative policy: truncate the receive amount, never round up.
  const value=side==='sell'?a.integer*p.integer*10n**BigInt(outputScale)/(10n**BigInt(a.scale+p.scale)):
    a.integer*10n**BigInt(p.scale+outputScale)/(p.integer*10n**BigInt(a.scale));
  return decimalString(value,outputScale);
}
export function formatDecimal(value:string):string {
  const [whole,fraction]=value.split('.');return whole!.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(fraction?'.'+fraction:'');
}
export type * from './sell.js';
