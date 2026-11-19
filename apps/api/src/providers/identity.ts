import type { IdentityProvider } from '@bridle/domain';

// Implementations return only identities validated server-side, never client claims.
export interface VerifiedIdentity {
  provider:IdentityProvider;subject:string;email:string;emailVerified:boolean;fullName?:string;privateRelay?:boolean;
}
export interface IdentityAdapter {
  authorization(input:{state:string;nonce:string;codeChallenge:string}):{authorizationUrl:string;redirectUri:string;credentialType?:'id_token'|'authorization_code'|'apple_native'};
  exchange(input:{code?:string;idToken?:string;nonce:string;codeVerifier:string;fullName?:string}):Promise<VerifiedIdentity>;
}

// Explicitly injected by tests. This adapter is never enabled by sandbox config.
export function createMockIdentity(provider:IdentityProvider,fixture:{code:string;nonce?:string;identity:Omit<VerifiedIdentity,'provider'>;outage?:boolean}):IdentityAdapter {
  return {
    authorization:()=>({authorizationUrl:'https://identity.example.test/authorize',redirectUri:'bridle://auth'}),
    async exchange(input) {
      if(fixture.outage)throw new Error('Synthetic identity outage');
      if(input.code!==fixture.code||(fixture.nonce&&fixture.nonce!==input.nonce))throw new Error('Invalid identity callback');
      return {provider,...fixture.identity};
    },
  };
}
