import { createHmac,timingSafeEqual } from 'node:crypto';
import type { VerificationMode,VerificationState } from '@bridle/domain';

export interface VerifiedKycEvent {eventId:string;sessionId:string;sequence:number;state:VerificationState;}
export interface VerificationAdapter {
  readonly mode:VerificationMode;
  issueSession(input:{id:string;userId:string;now:number}):Promise<{providerReference:string;expiresAt:Date}>;
  verifyCallback(body:string,headers:Record<string,string|undefined>):Promise<VerifiedKycEvent|null>;
}
export const unavailableVerification:VerificationAdapter={
  mode:'unavailable',async issueSession(){throw new Error('Smile ID account and policies are pending');},async verifyCallback(){return null;},
};

// This is a private fixture protocol, NOT Smile ID's SDK, signature format or API.
// Normal sandbox accounts never select it through runtime configuration.
export function createMockVerification(secret:string,now:()=>number=Date.now):VerificationAdapter {
  if(secret.length<32)throw new Error('Mock KYC needs a private callback secret');
  return {
    mode:'mock',
    async issueSession(input){return {providerReference:'mock:'+input.id,expiresAt:new Date(input.now+600000)};},
    async verifyCallback(body,headers){
      const timestamp=headers['x-bridle-mock-timestamp']??'',signature=headers['x-bridle-mock-signature']??'';
      if(!/^\d{10}$/.test(timestamp)||Math.abs(now()-Number(timestamp)*1000)>300000||!/^[a-f0-9]{64}$/.test(signature))return null;
      const expected=createHmac('sha256',secret).update(timestamp+'.'+body).digest();
      if(!timingSafeEqual(expected,Buffer.from(signature,'hex')))return null;
      try{
        const event=JSON.parse(body),uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
        if(!event||typeof event!=='object'||Array.isArray(event)||Object.keys(event).sort().join(',')!=='eventId,sequence,sessionId,state'||
          typeof event.eventId!=='string'||!uuid.test(event.eventId)||typeof event.sessionId!=='string'||!uuid.test(event.sessionId)||
          !Number.isSafeInteger(event.sequence)||event.sequence<1||event.sequence>2147483647||
          !['pending','verified','needs_action','rejected'].includes(event.state))return null;
        return event;
      }catch{return null;}
    },
  };
}
