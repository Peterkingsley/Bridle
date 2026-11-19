import type { TradeAction,TradeEligibility,VerificationSummary } from '@bridle/domain';
import { accountRequest } from '../auth/api';

export const verificationStatus=(signal?:AbortSignal)=>accountRequest<VerificationSummary>('/v1/kyc',undefined,signal);
export const startVerification=()=>accountRequest<VerificationSummary>('/v1/kyc/sessions',{});
export const verificationAction=(id:string,action:'resume'|'submit'|'cancel')=>
  accountRequest<VerificationSummary>('/v1/kyc/sessions/'+encodeURIComponent(id)+'/'+action,{});
export const tradeEligibility=(action:TradeAction,signal?:AbortSignal)=>accountRequest<TradeEligibility>('/v1/trade/eligibility',{action},signal);
