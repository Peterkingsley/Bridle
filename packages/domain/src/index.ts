export type Environment = 'mock' | 'sandbox' | 'production';
export type * from './trade.js';
export type * from './registration.js';
export type * from './kyc.js';
export type * from './home.js';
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
