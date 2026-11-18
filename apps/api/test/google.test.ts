import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalJWKSet,exportJWK,generateKeyPair,SignJWT,type JWTPayload } from 'jose';
import { createGoogleIdentity } from '../src/providers/google.js';
import { readConfig } from '../src/config.js';

const web='123-web.apps.googleusercontent.com',native='123-native.apps.googleusercontent.com',email='owner@example.test';
async function fixture(){
  const {privateKey,publicKey}=await generateKeyPair('RS256'),jwk=await exportJWK(publicKey);
  const clock=Date.now(),seconds=Math.floor(clock/1000),nonce='a'.repeat(64);
  const adapter=createGoogleIdentity({webClientId:web,nativeClientIds:[native],testEmails:[email],
    keys:createLocalJWKSet({keys:[{...jwk,kid:'test-key',alg:'RS256'}]}),now:()=>clock});
  const claims={iss:'https://accounts.google.com',aud:web,azp:native,sub:'google-subject',email,email_verified:true,nonce,iat:seconds,exp:seconds+3600,name:'Google Trader'};
  const sign=(overrides:JWTPayload={})=>new SignJWT({...claims,...overrides}).setProtectedHeader({alg:'RS256',kid:'test-key'}).sign(privateKey);
  const verify=(idToken:string)=>adapter.exchange({idToken,nonce,codeVerifier:'unused-in-native-id-token-mode'});
  return {adapter,sign,verify,nonce,seconds};
}
test('Google adapter validates an RS256 signature and binds nonce, issuer, audience, freshness and authorized party',async()=>{
  const h=await fixture();
  const token=await h.sign();
  assert.deepEqual(await h.verify(token),{provider:'google',subject:'google-subject',email,emailVerified:true,fullName:'Google Trader'});
  for(const claims of [{nonce:'wrong'},{iss:'https://attacker.test'},{aud:native},{azp:'unknown-client'},
    {exp:h.seconds-60},{iat:h.seconds-1000},{iat:h.seconds+100},{email_verified:false},{email:'other@example.test'},{sub:''}]){
    await assert.rejects(h.verify(await h.sign(claims)));
  }
  const parts=token.split('.');
  parts[1]=Buffer.from(JSON.stringify({sub:'forged',email,email_verified:true})).toString('base64url');
  await assert.rejects(h.verify(parts.join('.')));
  const other=await generateKeyPair('RS256');
  await assert.rejects(h.verify(await new SignJWT({}).setProtectedHeader({alg:'RS256',kid:'test-key'}).sign(other.privateKey)));
  await assert.rejects(h.adapter.exchange({code:'authorization-code',nonce:h.nonce,codeVerifier:'unused'}));
  await assert.rejects(h.adapter.exchange({idToken:token,code:'ambiguous',nonce:h.nonce,codeVerifier:'unused'}));
});
test('Google adapter rejects missing required claims, alternate algorithms and ambiguous audience',async()=>{
  const h=await fixture();
  for(const name of ['exp','iat','nonce','sub','email','email_verified'])await assert.rejects(h.verify(await h.sign({[name]:undefined})));
  await assert.rejects(h.verify(await h.sign({aud:[web,native]})));
  const hs=await new SignJWT({}).setProtectedHeader({alg:'HS256'}).sign(new Uint8Array(32));
  await assert.rejects(h.verify(hs));
});
test('Google runtime remains off by default and sandbox enabling requires complete configuration',()=>{
  assert.equal(readConfig({}).google,undefined);
  const settings={BRIDLE_ENV:'sandbox',BRIDLE_GOOGLE_ENABLED:'true',BRIDLE_DATABASE_URL:'postgres://localhost/bridle_sandbox',
    BRIDLE_OTP_PEPPER:'p'.repeat(32),BRIDLE_GOOGLE_WEB_CLIENT_ID:web,BRIDLE_GOOGLE_NATIVE_CLIENT_IDS:native,BRIDLE_GOOGLE_TEST_EMAILS:email};
  assert.equal(readConfig(settings).google?.webClientId,web);
  for(const name of ['BRIDLE_DATABASE_URL','BRIDLE_OTP_PEPPER','BRIDLE_GOOGLE_WEB_CLIENT_ID','BRIDLE_GOOGLE_NATIVE_CLIENT_IDS','BRIDLE_GOOGLE_TEST_EMAILS']){
    assert.throws(()=>readConfig({...settings,[name]:''}));
  }
  assert.throws(()=>readConfig({...settings,BRIDLE_ENV:'mock',BRIDLE_DATABASE_URL:'postgres://localhost/bridle_mock'}));
  assert.throws(()=>readConfig({BRIDLE_GOOGLE_ENABLED:'yes'}));
});
