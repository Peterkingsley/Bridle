import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runGoogleSignIn } from '../src/auth/google-flow';

const pending={challengeToken:'a'.repeat(64),state:'b'.repeat(64),nonce:'c'.repeat(64),credentialType:'id_token'};
function fixture(){
  const calls:{path:string;body:unknown}[]=[];
  const account={kind:'authenticated',account:{userId:'verified-user',emailVerified:true,newAccount:true}};
  const options={intent:'signup' as const,deviceLabel:'Bridle android',verifier:()=> 'v'.repeat(64),challenge:async()=> 'h'.repeat(43),
    token:async(nonce:string)=>{assert.equal(nonce,pending.nonce);return 'signed-google-token' as string|null;},
    request:async<T>(path:string,body:unknown):Promise<T>=>{calls.push({path,body});return (path.endsWith('/start')?pending:path.endsWith('/complete')?account:undefined) as T;}};
  return {options,calls,account};
}
test('Google client submits only native token and bound request proof, then closes the challenge',async()=>{
  const h=fixture();assert.deepEqual(await runGoogleSignIn(h.options),h.account);
  assert.deepEqual(h.calls.map(value=>value.path),['/v1/auth/social/start','/v1/auth/social/complete','/v1/auth/social/cancel']);
  assert.deepEqual(h.calls[1]!.body,{provider:'google',challengeToken:pending.challengeToken,state:pending.state,
    idToken:'signed-google-token',codeVerifier:'v'.repeat(64),deviceLabel:'Bridle android'});
});
test('Google cancellation creates no session; SDK and server failures still close their challenge',async()=>{
  const canceled=fixture();canceled.options.token=async()=>null;
  assert.equal(await runGoogleSignIn(canceled.options),null);
  assert.equal(canceled.calls.some(value=>value.path.endsWith('/complete')),false);
  assert.equal(canceled.calls.at(-1)?.path,'/v1/auth/social/cancel');
  const failed=fixture();failed.options.token=async()=>{throw new Error('Native unavailable');};
  await assert.rejects(runGoogleSignIn(failed.options),/Native unavailable/);
  assert.equal(failed.calls.at(-1)?.path,'/v1/auth/social/cancel');
  const rejected=fixture(),request=rejected.options.request;
  rejected.options.request=async<T>(path:string,body:unknown)=>{if(path.endsWith('/complete'))throw new Error('Rejected token');return request<T>(path,body);};
  await assert.rejects(runGoogleSignIn(rejected.options),/Rejected token/);
  assert.equal(rejected.calls.at(-1)?.path,'/v1/auth/social/cancel');
});
