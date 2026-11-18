import type { LoginResult } from '@bridle/domain';

type Start={challengeToken:string;state:string;nonce:string;credentialType?:string};
export async function runGoogleSignIn(options:{intent:'signup'|'login';deviceLabel:string;
  verifier:()=>string;challenge:(verifier:string)=>Promise<string>;token:(nonce:string)=>Promise<string|null>;
  request:<T>(path:string,body:unknown)=>Promise<T>}):Promise<LoginResult|null>{
  const codeVerifier=options.verifier();
  const pending=await options.request<Start>('/v1/auth/social/start',{
    provider:'google',intent:options.intent,codeChallenge:await options.challenge(codeVerifier),
  });
  try{
    if(pending.credentialType!=='id_token'||!/^[a-f0-9]{64}$/.test(pending.challengeToken)||
      !/^[a-f0-9]{64}$/.test(pending.nonce)||!/^[a-f0-9]{64}$/.test(pending.state))throw new Error('Invalid Google sign-in request');
    const idToken=await options.token(pending.nonce);
    if(!idToken)return null;
    return await options.request<LoginResult>('/v1/auth/social/complete',{
      provider:'google',challengeToken:pending.challengeToken,state:pending.state,idToken,codeVerifier,deviceLabel:options.deviceLabel,
    });
  }finally{
    // Best effort on cancel/failure; successful completion has already consumed it.
    await options.request('/v1/auth/social/cancel',{challengeToken:pending.challengeToken}).catch(()=>{});
  }
}
