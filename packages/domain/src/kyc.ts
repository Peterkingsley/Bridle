export type VerificationState='unverified'|'started'|'pending'|'verified'|'needs_action'|'rejected'|'unavailable';
export type VerificationMode='unavailable'|'mock';
export type VerificationErrorCode='KYC_REQUIRED'|'POLICY_PENDING'|'PROVIDER_UNAVAILABLE'|'INVALID_CALLBACK'|'NOT_FOUND'|'CONFLICT'|'ATTEMPT_LIMIT';
export interface VerificationStartRestriction {
  reason:'submission_limit'|'session_limit'|'session_cooldown';
  retryAt:string;
}
export type TradeAction='quote_acceptance'|'funding'|'deposit'|'payout';
export interface TradeEligibility {
  allowed:boolean;
  reason:'eligible'|'verification_required'|'verification_pending'|'needs_action'|'rejected'|'provider_unavailable'|'policy_pending';
  mode:VerificationMode;
}
export interface VerificationSession {
  id:string;
  state:VerificationState;
  expiresAt:string;
  updatedAt:string;
}
export interface VerificationSummary {
  state:VerificationState;
  provider:'smile_id';
  mode:VerificationMode;
  available:boolean;
  canStart:boolean;
  startRestriction?:VerificationStartRestriction;
  session?:VerificationSession;
  eligibility:TradeEligibility;
}
