import { AccountError } from './session-client';
import type { AppleCredential } from './apple-flow';

export async function nativeAppleCredential(_request:{nonce:string;state:string}):Promise<AppleCredential|null>{
  void _request;
  throw new AccountError('PROVIDER_UNAVAILABLE','Sign in with Apple is available in the Bridle iPhone app. Use your email and password here.');
}
