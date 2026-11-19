import type { LoginResult } from '@bridle/domain';

export type AppleCredential={idToken:string;code:string;state:string;fullName?:string;clearName?:()=>Promise<void>};
type Start={challengeToken:string;state:string;nonce:string;credentialType?:string};

export async function runAppleSignIn(options:{intent:'signup'|'login';deviceLabel:string;
  verifier:()=>string;challenge:(verifier:string)=>Promise<string>;
  credential:(request:{nonce:string;state:string})=>Promise<AppleCredential|null>;
  request:<T>(path:string,body:unknown)=>Promise<T>}):Promise<LoginResult|null>{
  const codeVerifier=options.verifier();
  const pending=await options.request<Start>('/v1/auth/social/start',{
    provider:'apple',intent:options.intent,codeChallenge:await options.challenge(codeVerifier),
  });
  try{
    if(pending.credentialType!=='apple_native'||!/^[a-f0-9]{64}$/.test(pending.challengeToken)||
      !/^[a-f0-9]{64}$/.test(pending.nonce)||!/^[a-f0-9]{64}$/.test(pending.state))throw new Error('Invalid Apple sign-in request');
    const result=await options.credential({nonce:pending.nonce,state:pending.state});
    if(!result)return null;
    if(result.state!==pending.state||!result.idToken||!result.code)throw new Error('Invalid Apple sign-in response');
    const completed=await options.request<LoginResult>('/v1/auth/social/complete',{
      provider:'apple',challengeToken:pending.challengeToken,state:pending.state,idToken:result.idToken,code:result.code,
      codeVerifier,deviceLabel:options.deviceLabel,...(result.fullName?{fullName:result.fullName}:{}),
    });
    // The server now retains the profile; a failed request keeps only the retry name locally.
    await result.clearName?.().catch(()=>{});
    return completed;
  }finally{
    await options.request('/v1/auth/social/cancel',{challengeToken:pending.challengeToken}).catch(()=>{});
  }
}
