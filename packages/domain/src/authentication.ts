import type { AccountProfile, PendingSignup, RegistrationError } from './registration.js';

export type IdentityProvider = 'google' | 'apple';
export type AuthErrorCode = RegistrationError | 'INVALID_CREDENTIALS' | 'AUTHENTICATION_REQUIRED'
  | 'PROVIDER_UNAVAILABLE' | 'INVALID_CALLBACK' | 'ACCOUNT_LINK_REQUIRED' | 'PASSWORD_UNAVAILABLE';
export interface SessionCredentials { sessionToken?: string; refreshToken?: string; }
export interface AuthenticatedAccount extends AccountProfile, SessionCredentials { newAccount?: boolean; }
export type LoginResult = { kind:'authenticated'; account:AuthenticatedAccount }
  | { kind:'email_code'; pending:PendingSignup };
export type ChallengePurpose = 'password_reset' | 'login_second_factor' | 'security_change';
