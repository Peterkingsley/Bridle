import { createRemoteJWKSet,jwtVerify,type JWTVerifyGetKey } from 'jose';
import type { IdentityAdapter } from './identity.js';

// Fixed Google key origin; callback input can never choose a key URL or algorithm.
const googleKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'),{timeoutDuration:5000});
export function createGoogleIdentity(options:{webClientId:string;nativeClientIds:string[];testEmails:string[];keys?:JWTVerifyGetKey;now?:()=>number}):IdentityAdapter {
  const clients=new Set([options.webClientId,...options.nativeClientIds]);
  const allowedEmails=new Set(options.testEmails.map(value=>value.toLowerCase()));
  return {
    authorization:()=>({authorizationUrl:'',redirectUri:'',credentialType:'id_token'}),
    async exchange(input) {
      if(!input.idToken||input.code)throw new Error('Expected a native Google ID token');
      const {payload}=await jwtVerify(input.idToken,options.keys??googleKeys,{
        algorithms:['RS256'],issuer:['https://accounts.google.com','accounts.google.com'],audience:options.webClientId,
        requiredClaims:['sub','iat','exp','nonce','email','email_verified'],maxTokenAge:'10m',clockTolerance:5,
        currentDate:new Date(options.now?.()??Date.now()),
      });
      if(payload.nonce!==input.nonce||payload.email_verified!==true||typeof payload.email!=='string'||
        !allowedEmails.has(payload.email.toLowerCase())||!payload.sub||payload.sub.length>255||typeof payload.aud!=='string'||
        (payload.azp!==undefined&&(typeof payload.azp!=='string'||!clients.has(payload.azp))))throw new Error('Invalid Google identity claims');
      return {provider:'google',subject:payload.sub,email:payload.email,emailVerified:true,
        fullName:typeof payload.name==='string'?payload.name:undefined};
    },
  };
}
