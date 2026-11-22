import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {SessionCredentials} from '@bridle/domain';
import {AccountError,createAccountClient} from '../src/auth/session-client';

const denied=()=>new Response(JSON.stringify({error:{code:'AUTHENTICATION_REQUIRED',message:'Sign in to continue.'}}),{status:401});
const json=(value:unknown)=>new Response(JSON.stringify(value));
function vault(){
  let value:SessionCredentials|null={sessionToken:'old-access',refreshToken:'old-refresh'};
  return {requiresTokens:true,read:async()=>value,write:async(next:SessionCredentials)=>{value={...next};},clear:async()=>{value=null;}};
}
test('concurrent expired requests share one renewal and store both rotated credentials before retry',async()=>{
  const storage=vault();let renewals=0,expired=0;
  let release!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  const client=createAccountClient({baseUrl:()=> 'http://api.example.test',storage,onExpired:()=>{expired++;},fetcher:async(url,request)=>{
    if(String(url).endsWith('/refresh')){renewals++;await gate;return json({sessionToken:'new-access',refreshToken:'new-refresh'});}
    return (request?.headers as Record<string,string>).Authorization==='Bearer new-access'?json({userId:'verified-user'}):denied();
  }});
  const first=client.request('/v1/session'),second=client.request('/v1/home'),bank=client.request('/v1/bank-accounts'),buy=client.request('/v1/buy/draft'),sell=client.request('/v1/sell/draft');
  await new Promise(resolve=>setTimeout(resolve,10));release();
  assert.deepEqual(await Promise.all([first,second,bank,buy,sell]),[{userId:'verified-user'},{userId:'verified-user'},{userId:'verified-user'},{userId:'verified-user'},{userId:'verified-user'}]);
  assert.equal(renewals,1);assert.equal(expired,0);
  assert.deepEqual(await storage.read(),{sessionToken:'new-access',refreshToken:'new-refresh'});
});
test('revoked refresh clears credentials and cannot loop or grant access',async()=>{
  const storage=vault();let requests=0,expired=0;
  const client=createAccountClient({baseUrl:()=> 'http://api.example.test',storage,onExpired:()=>{expired++;},fetcher:async()=>{requests++;return denied();}});
  await assert.rejects(client.request('/v1/session'),error=>error instanceof AccountError&&error.code==='AUTHENTICATION_REQUIRED');
  assert.equal(requests,2);assert.equal(expired,1);assert.equal(await storage.read(),null);
});
test('offline renewal preserves credentials for retry and invalid login never triggers refresh',async()=>{
  const storage=vault();let expired=0,refreshes=0;
  const client=createAccountClient({baseUrl:()=> 'http://api.example.test',storage,onExpired:()=>{expired++;},fetcher:async(url)=>{
    if(String(url).endsWith('/refresh')){refreshes++;throw new Error('Synthetic offline');}
    if(String(url).endsWith('/login'))return new Response(JSON.stringify({error:{code:'INVALID_CREDENTIALS',message:'Email or password is incorrect.'}}),{status:401});
    return denied();
  }});
  await assert.rejects(client.request('/v1/session'),error=>error instanceof AccountError&&error.code==='SERVICE_UNAVAILABLE');
  assert.ok(await storage.read());assert.equal(expired,0);assert.equal(refreshes,1);
  await assert.rejects(client.request('/v1/auth/login',{}),error=>error instanceof AccountError&&error.code==='INVALID_CREDENTIALS');
  assert.equal(refreshes,1);
});
