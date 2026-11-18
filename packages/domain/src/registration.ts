export interface SignupInput {
  fullName: string;
  email: string;
  password: string;
}

export interface EmailChallenge {
  emailMasked: string;
  expiresAt: string;
  resendAt: string;
  attemptsRemaining: number;
}

export interface PendingSignup extends EmailChallenge {
  challengeToken: string;
}

export type RegistrationError = 'INVALID_CODE' | 'EXPIRED_CODE' | 'TOO_MANY_ATTEMPTS'
  | 'RESEND_COOLDOWN' | 'RATE_LIMITED' | 'CHALLENGE_CLOSED' | 'SERVICE_UNAVAILABLE' | 'INVALID_REQUEST';

export interface AccountProfile {
  userId: string;
  fullName: string;
  emailVerified: true;
  kycStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
}

export interface VerifiedSignup extends AccountProfile {
  kycStatus: 'unverified';
  sessionToken?: string;
  refreshToken?: string;
}
