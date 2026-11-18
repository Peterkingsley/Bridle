import { AccountError } from './session-client';
export async function nativeGoogleToken(_nonce:string):Promise<string|null>{
  void _nonce;
  throw new AccountError('PROVIDER_UNAVAILABLE','Google sign-in isn’t set up yet for this browser. Use your email and password.');
}
