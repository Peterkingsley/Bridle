import { Platform } from 'react-native';
import type { AccountProfile,AuthenticatedAccount,EmailChallenge,IdentityProvider,LoginResult,PendingSignup,SignupInput,VerifiedSignup } from '@bridle/domain';
import { clearCredentials,loadCredentials,saveCredentials,savePendingSignup,savePendingAccess } from './vault';
import type { RestoreSession } from '../onboarding/flow';
import { AccountError,createAccountClient } from './session-client';
import * as Crypto from 'expo-crypto';
import { nativeGoogleToken } from './google-sdk';
import { runGoogleSignIn } from './google-flow';
import { nativeAppleCredential } from './apple-sdk';
import { runAppleSignIn } from './apple-flow';
export {AccountError} from './session-client';
const apiBaseUrl=()=>process.env.EXPO_PUBLIC_BRIDLE_API_URL||'https://bridle-api-sandbox.onrender.com';

const expiredListeners=new Set<()=>void>();
export function onSessionExpired(listener:()=>void){expiredListeners.add(listener);return()=>{expiredListeners.delete(listener);};}
const client=createAccountClient({baseUrl:apiBaseUrl,
  storage:{read:loadCredentials,write:saveCredentials,clear:clearCredentials,requiresTokens:Platform.OS!=='web'},
  onExpired:()=>{for(const listener of expiredListeners)listener();}});
export const accountRequest=client.request;
export const accountDownload=client.download;

async function acceptAccount(account:AuthenticatedAccount) {
  if(account.sessionToken&&account.refreshToken){
    try{await saveCredentials({sessionToken:account.sessionToken,refreshToken:account.refreshToken});}
    catch{await client.raw('/v1/auth/logout',{refreshToken:account.refreshToken}).catch(()=>{});throw new AccountError('SERVICE_UNAVAILABLE','We couldn’t save your session. Please try again.');}
  }
  const session=await accountRequest<AccountProfile>('/v1/session');
  if(session.userId!==account.userId||session.emailVerified!==true)throw new AccountError('SERVICE_UNAVAILABLE','We couldn’t restore your account. Please try logging in.');
  await savePendingSignup(null);await savePendingAccess(null);
  return {...session,newAccount:account.newAccount};
}
export async function startSignup(input:SignupInput):Promise<PendingSignup> {
  const pending=await accountRequest<PendingSignup>('/v1/auth/signup',input);
  try{await savePendingSignup(pending);}catch{await accountRequest('/v1/auth/signup/cancel',{challengeToken:pending.challengeToken}).catch(()=>{});throw new AccountError('SERVICE_UNAVAILABLE','We couldn’t save your verification. Please try again.');}
  return pending;
}
export const resumeSignup=(challengeToken:string)=>accountRequest<EmailChallenge>('/v1/auth/signup/resume',{challengeToken});
export const resendSignup=(challengeToken:string)=>accountRequest<EmailChallenge>('/v1/auth/signup/resend',{challengeToken});
export async function cancelSignup(challengeToken:string){await accountRequest('/v1/auth/signup/cancel',{challengeToken});await savePendingSignup(null);}
export async function verifySignup(challengeToken:string,code:string):Promise<VerifiedSignup> {
  const result=await acceptAccount(await accountRequest<VerifiedSignup>('/v1/auth/signup/verify',{challengeToken,code}));
  return {...result,kycStatus:'unverified'};
}
export async function login(email:string,password:string):Promise<LoginResult> {
  const result=await accountRequest<LoginResult>('/v1/auth/login',{email,password,deviceLabel:Platform.OS==='web'?'Bridle browser':'Bridle '+Platform.OS});
  if(result.kind==='authenticated')return {kind:'authenticated',account:await acceptAccount(result.account)};
  await clearCredentials();
  try{await savePendingAccess({purpose:'login',pending:result.pending});}
  catch{await accountRequest('/v1/auth/login/code/cancel',{challengeToken:result.pending.challengeToken}).catch(()=>{});throw new AccountError('SERVICE_UNAVAILABLE','We couldn’t save your verification. Please try again.');}
  return result;
}
export async function startRecovery(email:string) {
  const pending=await accountRequest<PendingSignup>('/v1/auth/recovery',{email});
  try{await savePendingAccess({purpose:'recovery',pending});}
  catch{await accountRequest('/v1/auth/recovery/cancel',{challengeToken:pending.challengeToken}).catch(()=>{});throw new AccountError('SERVICE_UNAVAILABLE','We couldn’t save your verification. Please try again.');}
  return pending;
}
const challengePath=(purpose:'login'|'recovery')=>'/v1/auth/'+(purpose==='login'?'login/code':'recovery');
export const resumeAccess=(purpose:'login'|'recovery',challengeToken:string)=>accountRequest<EmailChallenge>(challengePath(purpose)+'/resume',{challengeToken});
export async function resendAccess(purpose:'login'|'recovery',pending:PendingSignup) {
  const next={...pending,...await accountRequest<EmailChallenge>(challengePath(purpose)+'/resend',{challengeToken:pending.challengeToken})};
  await savePendingAccess({purpose,pending:next});return next;
}
export async function cancelAccess(purpose:'login'|'recovery',challengeToken:string){await accountRequest(challengePath(purpose)+'/cancel',{challengeToken});await savePendingAccess(null);}
export async function verifyLogin(challengeToken:string,code:string){return acceptAccount(await accountRequest<AuthenticatedAccount>('/v1/auth/login/code/verify',{challengeToken,code}));}
export async function verifyReset(challengeToken:string,code:string) {
  const result=await accountRequest<{resetToken:string}>('/v1/auth/recovery/verify',{challengeToken,code});
  await savePendingAccess(null);return result.resetToken;
}
export async function resetPassword(resetToken:string,password:string){await accountRequest('/v1/auth/recovery/reset',{resetToken,password});await clearCredentials();}
export async function signOut() {
  const credentials=await loadCredentials();
  let confirmed=true;
  try{await client.raw('/v1/auth/logout',credentials?.refreshToken?{refreshToken:credentials.refreshToken}:{});}
  catch(error){if(Platform.OS==='web')throw error;confirmed=false;}
  await clearCredentials();await savePendingAccess(null);await savePendingSignup(null);
  return confirmed;
}
export type SecurityState={passwordAvailable:boolean;twoStepEnabled:boolean};
export type SignedInDevice={id:string;label:string;createdAt:string;lastSeenAt:string;current:boolean};
export const securityState=()=>accountRequest<SecurityState>('/v1/auth/security');
export const signedInDevices=async()=> (await accountRequest<{devices:SignedInDevice[]}>('/v1/auth/sessions')).devices;
export const revokeDevice=(sessionId:string)=>accountRequest<void>('/v1/auth/sessions/revoke',{sessionId});
export const changePassword=(currentPassword:string,newPassword:string)=>accountRequest<void>('/v1/auth/security/password',{currentPassword,newPassword});
export const beginTwoStep=()=>accountRequest<PendingSignup>('/v1/auth/security/two-step/start',{});
export const resumeTwoStep=(challengeToken:string)=>accountRequest<EmailChallenge>('/v1/auth/security/two-step/resume',{challengeToken});
export const resendTwoStep=(challengeToken:string)=>accountRequest<EmailChallenge>('/v1/auth/security/two-step/resend',{challengeToken});
export const cancelTwoStep=(challengeToken:string)=>accountRequest<void>('/v1/auth/security/two-step/cancel',{challengeToken});
export const verifyTwoStep=(challengeToken:string,code:string,enabled:boolean)=>accountRequest<void>('/v1/auth/security/two-step/verify',{challengeToken,code,enabled});
export async function signInWithProvider(provider:IdentityProvider,intent:'signup'|'login'='login'):Promise<LoginResult|null> {
  const enabled=await accountRequest<Record<IdentityProvider,boolean>>('/v1/auth/providers');
  if(!enabled[provider])throw new AccountError('PROVIDER_UNAVAILABLE',(provider==='google'?'Google':'Apple')+' sign-in isn’t set up yet. Use your email and password.');
  if(provider==='apple'&&Platform.OS!=='ios'){await nativeAppleCredential({nonce:'',state:''});return null;}
  if(provider==='google'&&Platform.OS==='web'){await nativeGoogleToken('');return null;}
  const options={intent,deviceLabel:'Bridle '+Platform.OS,
    verifier:()=>Array.from(Crypto.getRandomBytes(48),value=>value.toString(16).padStart(2,'0')).join(''),
    challenge:async (verifier:string)=>(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,verifier,{encoding:Crypto.CryptoEncoding.BASE64}))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''),
    request:accountRequest};
  const result=provider==='apple'?await runAppleSignIn({...options,credential:nativeAppleCredential})
    :await runGoogleSignIn({...options,token:nativeGoogleToken});
  if(!result)return null;
  if(result.kind==='authenticated')return {kind:'authenticated',account:await acceptAccount(result.account)};
  await clearCredentials();
  try{await savePendingAccess({purpose:'login',pending:result.pending});}
  catch{await accountRequest('/v1/auth/login/code/cancel',{challengeToken:result.pending.challengeToken}).catch(()=>{});throw new AccountError('SERVICE_UNAVAILABLE','We couldn’t save your verification. Please try again.');}
  return result;
}
export const restoreAccountSession:RestoreSession=async signal=>{
  if(!apiBaseUrl())return 'signed-out';
  try {
    const account=await accountRequest<AccountProfile>('/v1/session',undefined,signal);
    if(typeof account.userId!=='string'||account.emailVerified!==true||typeof account.fullName!=='string')return 'unavailable';
    return {state:'authenticated',account};
  }catch(error){return error instanceof AccountError&&error.code==='AUTHENTICATION_REQUIRED'?'signed-out':'unavailable';}
};
