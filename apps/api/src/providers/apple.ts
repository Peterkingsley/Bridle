import { createRemoteJWKSet,importPKCS8,jwtVerify,SignJWT,type JWTVerifyGetKey } from 'jose';
import type { IdentityAdapter } from './identity.js';

const issuer='https://appleid.apple.com';
const appleKeys=createRemoteJWKSet(new URL(issuer+'/auth/keys'),{timeoutDuration:5000});

export async function createAppleIdentity(options:{clientId:string;teamId:string;keyId:string;privateKey:string;
  testEmails:string[];keys?:JWTVerifyGetKey;fetcher?:typeof fetch;now?:()=>number}):Promise<IdentityAdapter>{
  const key=await importPKCS8(options.privateKey,'ES256');
  const allowed=new Set(options.testEmails.map(email=>email.toLowerCase()));
  const now=options.now??Date.now;
  async function verify(token:string,nonce:string){
    const {payload}=await jwtVerify(token,options.keys??appleKeys,{
      algorithms:['RS256'],issuer,audience:options.clientId,
      requiredClaims:['sub','iat','exp','nonce','email','email_verified'],maxTokenAge:'10m',clockTolerance:5,
      currentDate:new Date(now()),
    });
    if(payload.aud!==options.clientId||payload.nonce!==nonce||!payload.sub||payload.sub.length>255||
      ![true,'true'].includes(payload.email_verified as boolean|string)||typeof payload.email!=='string'||
      !allowed.has(payload.email.toLowerCase()))throw new Error('Invalid Apple identity claims');
    return payload;
  }
  return {
    authorization:()=>({authorizationUrl:'',redirectUri:'',credentialType:'apple_native'}),
    async exchange(input){
      if(!input.idToken||!input.code)throw new Error('Expected Apple identity token and authorization code');
      // Validate the device token before sending the one-time code to Apple's fixed endpoint.
      const device=await verify(input.idToken,input.nonce);
      const seconds=Math.floor(now()/1000);
      const secret=await new SignJWT({}).setProtectedHeader({alg:'ES256',kid:options.keyId})
        .setIssuer(options.teamId).setSubject(options.clientId).setAudience(issuer)
        .setIssuedAt(seconds).setExpirationTime(seconds+300).sign(key);
      const response=await (options.fetcher??fetch)(issuer+'/auth/token',{
        method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},redirect:'error',
        signal:AbortSignal.timeout(5000),body:new URLSearchParams({client_id:options.clientId,client_secret:secret,
          code:input.code,grant_type:'authorization_code'}),
      });
      if(!response.ok)throw new Error('Apple rejected the authorization code');
      const result:unknown=await response.json();
      if(!result||typeof result!=='object'||!('id_token' in result)||typeof result.id_token!=='string')throw new Error('Missing Apple token response');
      const exchanged=await verify(result.id_token,input.nonce);
      if(exchanged.sub!==device.sub||exchanged.email!==device.email)throw new Error('Apple credentials do not match');
      // Apple supplies the name separately, once. It is display data, never identity proof.
      const fullName=input.fullName?.replaceAll('\0','').trim().slice(0,100)||undefined;
      return {provider:'apple',subject:exchanged.sub!,email:exchanged.email as string,emailVerified:true,fullName,
        privateRelay:exchanged.is_private_email===true||exchanged.is_private_email==='true'};
    },
  };
}
