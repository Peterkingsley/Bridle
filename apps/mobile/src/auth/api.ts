import type { AccountProfile, EmailChallenge, PendingSignup, RegistrationError, SignupInput, VerifiedSignup } from '@bridle/domain';
import { loadSessionToken, savePendingSignup, saveSessionToken } from './vault';
import type { RestoreSession } from '../onboarding/flow';

export class AccountError extends Error {
  constructor(public code: RegistrationError | 'AUTHENTICATION_REQUIRED', message: string, public retryAfter?: number) { super(message); }
}

export async function accountRequest<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const base = process.env.EXPO_PUBLIC_BRIDLE_API_URL;
  if (!base) throw new AccountError('SERVICE_UNAVAILABLE','Account access is currently unavailable. Please try again later.');
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort',abort,{ once:true });
  if (signal?.aborted) abort();
  const timer = setTimeout(abort,10000);
  try {
    const token = await loadSessionToken();
    const response = await fetch(base.replace(/\/$/,'') + path, {
      method:body === undefined ? 'GET' : 'POST', credentials:'include', signal:controller.signal,
      headers:{ Accept:'application/json',...(body === undefined ? {} : { 'Content-Type':'application/json' }),
        ...(token ? { Authorization:'Bearer ' + token } : {}) },
      body:body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 204) return undefined as T;
    const result = await response.json();
    if (!response.ok) throw new AccountError(result.error?.code ?? 'SERVICE_UNAVAILABLE',
      result.error?.message ?? 'Something went wrong. Try again in a moment.',result.error?.retryAfter);
    return result as T;
  } catch (error) {
    if (error instanceof AccountError) throw error;
    throw new AccountError('SERVICE_UNAVAILABLE','Couldn’t connect. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',abort);
  }
}

export async function startSignup(input: SignupInput): Promise<PendingSignup> {
  const pending = await accountRequest<PendingSignup>('/v1/auth/signup',input);
  try { await savePendingSignup(pending); }
  catch {
    await accountRequest('/v1/auth/signup/cancel',{ challengeToken:pending.challengeToken }).catch(() => {});
    throw new AccountError('SERVICE_UNAVAILABLE','We couldn’t save your verification. Please try again.');
  }
  return pending;
}

export const resumeSignup = (challengeToken: string) => accountRequest<EmailChallenge>('/v1/auth/signup/resume',{ challengeToken });
export const resendSignup = (challengeToken: string) => accountRequest<EmailChallenge>('/v1/auth/signup/resend',{ challengeToken });

export async function cancelSignup(challengeToken: string) {
  await accountRequest('/v1/auth/signup/cancel',{ challengeToken });
  await savePendingSignup(null);
}

export async function verifySignup(challengeToken: string, code: string): Promise<VerifiedSignup> {
  const account = await accountRequest<VerifiedSignup>('/v1/auth/signup/verify',{ challengeToken,code });
  if (account.sessionToken) await saveSessionToken(account.sessionToken);
  const session = await accountRequest<VerifiedSignup>('/v1/session');
  if (session.userId !== account.userId || session.emailVerified !== true) {
    throw new AccountError('SERVICE_UNAVAILABLE','We couldn’t restore your account. Please try logging in.');
  }
  await savePendingSignup(null);
  return session;
}

export const restoreAccountSession: RestoreSession = async signal => {
  if (!process.env.EXPO_PUBLIC_BRIDLE_API_URL) return 'signed-out';
  try {
    const account = await accountRequest<AccountProfile>('/v1/session',undefined,signal);
    if (typeof account.userId !== 'string' || account.emailVerified !== true || typeof account.fullName !== 'string') return 'unavailable';
    return { state:'authenticated',account };
  } catch (error) {
    return error instanceof AccountError && error.code === 'AUTHENTICATION_REQUIRED' ? 'signed-out' : 'unavailable';
  }
};
