import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runAppleSignIn,type AppleCredential } from '../src/auth/apple-flow';

const pending={challengeToken:'a'.repeat(64),state:'b'.repeat(64),nonce:'c'.repeat(64),credentialType:'apple_native'};
function fixture(){
  const calls:{path:string;body:unknown}[]=[];
  const account={kind:'authenticated',account:{userId:'verified-user',emailVerified:true,newAccount:true}};
  const options={intent:'signup' as const,deviceLabel:'Bridle ios',verifier:()=> 'v'.repeat(64),challenge:async()=> 'h'.repeat(43),
    credential:async(request:{nonce:string;state:string}):Promise<AppleCredential|null>=>{
      assert.deepEqual(request,{nonce:pending.nonce,state:pending.state});
      return {idToken:'signed-apple-token',code:'single-use-code',state:pending.state,fullName:'Alex Trader'};
    },
    request:async<T>(path:string,body:unknown):Promise<T>=>{calls.push({path,body});return (path.endsWith('/start')?pending:path.endsWith('/complete')?account:undefined) as T;}};
  return {options,calls,account};
}

test('Apple submits both native credentials and request proof with first-login display name',async()=>{
  const h=fixture(),credential=h.options.credential;let cleared=false;
  h.options.credential=async request=>({...await credential(request)!,clearName:async()=>{cleared=true;}} as AppleCredential);
  assert.deepEqual(await runAppleSignIn(h.options),h.account);assert.equal(cleared,true);
  assert.deepEqual(h.calls[1]?.body,{provider:'apple',challengeToken:pending.challengeToken,state:pending.state,
    idToken:'signed-apple-token',code:'single-use-code',codeVerifier:'v'.repeat(64),deviceLabel:'Bridle ios',fullName:'Alex Trader'});
  assert.equal(h.calls.at(-1)?.path,'/v1/auth/social/cancel');
});

test('Apple cancellation and SDK/server failures close the request without creating a session',async()=>{
  const canceled=fixture();canceled.options.credential=async()=>null;
  assert.equal(await runAppleSignIn(canceled.options),null);
  assert.equal(canceled.calls.some(value=>value.path.endsWith('/complete')),false);
  assert.equal(canceled.calls.at(-1)?.path,'/v1/auth/social/cancel');
  const failed=fixture();failed.options.credential=async()=>{throw new Error('Unavailable');};
  await assert.rejects(runAppleSignIn(failed.options),/Unavailable/);
  assert.equal(failed.calls.at(-1)?.path,'/v1/auth/social/cancel');
  const rejected=fixture(),request=rejected.options.request;
  let cleared=false;const credential=rejected.options.credential;
  rejected.options.credential=async value=>({...await credential(value)!,clearName:async()=>{cleared=true;}} as AppleCredential);
  rejected.options.request=async<T>(path:string,body:unknown)=>{if(path.endsWith('/complete'))throw new Error('Rejected');return request<T>(path,body);};
  await assert.rejects(runAppleSignIn(rejected.options),/Rejected/);
  assert.equal(rejected.calls.at(-1)?.path,'/v1/auth/social/cancel');
  assert.equal(cleared,false);
});

test('Apple rejects mismatched state/missing credentials and supports returning users without a name',async()=>{
  const bad=fixture();bad.options.credential=async()=>({idToken:'signed',code:'code',state:'wrong'});
  await assert.rejects(runAppleSignIn(bad.options),/Invalid Apple/);
  assert.equal(bad.calls.some(value=>value.path.endsWith('/complete')),false);
  const returning=fixture();returning.options.credential=async()=>({idToken:'signed',code:'code',state:pending.state});
  assert.deepEqual(await runAppleSignIn(returning.options),returning.account);
  assert.equal('fullName' in (returning.calls[1]!.body as object),false);
});
