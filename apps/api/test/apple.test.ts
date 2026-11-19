import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalJWKSet,exportJWK,exportPKCS8,generateKeyPair,jwtVerify,SignJWT,type JWTPayload } from 'jose';
import { createAppleIdentity } from '../src/providers/apple.js';
import { readConfig } from '../src/config.js';

const clientId='com.bridle.app.sandbox',teamId='ABCDEFGHIJ',keyId='1234567890',email='tester@privaterelay.appleid.com';
async function fixture(){
  const apple=await generateKeyPair('RS256'),client=await generateKeyPair('ES256',{extractable:true});
  const jwk=await exportJWK(apple.publicKey),clock=Date.now(),seconds=Math.floor(clock/1000),nonce='a'.repeat(64);
  const claims={iss:'https://appleid.apple.com',aud:clientId,sub:'apple-subject',email,email_verified:'true',is_private_email:'true',
    nonce,iat:seconds,exp:seconds+600};
  const sign=(overrides:JWTPayload={})=>new SignJWT({...claims,...overrides}).setProtectedHeader({alg:'RS256',kid:'apple-key'}).sign(apple.privateKey);
  let responseToken=await sign(),status=200,calls=0;
  const adapter=await createAppleIdentity({clientId,teamId,keyId,privateKey:await exportPKCS8(client.privateKey),testEmails:[email],
    keys:createLocalJWKSet({keys:[{...jwk,kid:'apple-key',alg:'RS256'}]}),now:()=>clock,
    fetcher:async(url,init)=>{
      calls++;assert.equal(url,'https://appleid.apple.com/auth/token');assert.equal(init?.method,'POST');assert.equal(init?.redirect,'error');
      const body=new URLSearchParams(String(init?.body));
      assert.equal(body.get('code'),'single-use-code');assert.equal(body.get('client_id'),clientId);
      assert.equal(body.get('grant_type'),'authorization_code');assert.equal(body.has('redirect_uri'),false);
      const {payload,protectedHeader}=await jwtVerify(body.get('client_secret')!,client.publicKey,{
        algorithms:['ES256'],issuer:teamId,audience:'https://appleid.apple.com',subject:clientId,currentDate:new Date(clock)});
      assert.equal(protectedHeader.kid,keyId);assert.equal(payload.exp! - payload.iat!,300);
      return new Response(JSON.stringify({id_token:responseToken}),{status});
    }});
  const verify=(idToken:string,fullName?:string)=>adapter.exchange({idToken,code:'single-use-code',nonce,codeVerifier:'bound-request-proof',fullName});
  return {adapter,sign,verify,nonce,seconds,client,setToken:(value:string)=>{responseToken=value;},setStatus:(value:number)=>{status=value;},calls:()=>calls};
}

test('Apple verifies both signed tokens, exchanges the one-time code and preserves relay/name display data',async()=>{
  const h=await fixture();
  assert.equal(h.adapter.authorization({state:'state',nonce:h.nonce,codeChallenge:'proof'}).credentialType,'apple_native');
  assert.deepEqual(await h.verify(await h.sign(),'  Alex Trader  '),{
    provider:'apple',subject:'apple-subject',email,emailVerified:true,fullName:'Alex Trader',privateRelay:true});
  assert.equal(h.calls(),1);
  const returning=await h.verify(await h.sign({email_verified:true,is_private_email:false}));
  assert.equal(returning.fullName,undefined);assert.equal(returning.subject,'apple-subject');
});

test('Apple rejects invalid device claims/signatures before code exchange',async()=>{
  const h=await fixture();
  for(const value of [{nonce:'wrong'},{iss:'https://evil.test'},{aud:'other.app'},{aud:[clientId,'other.app']},
    {email_verified:false},{email_verified:'false'},{email:'unapproved@example.test'},{sub:''},
    {exp:h.seconds-60},{iat:h.seconds-1000},{iat:h.seconds+100}])await assert.rejects(h.verify(await h.sign(value)));
  for(const name of ['sub','iat','exp','nonce','email','email_verified'])await assert.rejects(h.verify(await h.sign({[name]:undefined})));
  const bad=await new SignJWT({}).setProtectedHeader({alg:'ES256',kid:'apple-key'}).sign(h.client.privateKey);
  await assert.rejects(h.verify(bad));assert.equal(h.calls(),0);
  const other=await generateKeyPair('RS256');
  const forged=await new SignJWT({}).setProtectedHeader({alg:'RS256',kid:'apple-key'}).sign(other.privateKey);
  await assert.rejects(h.verify(forged));assert.equal(h.calls(),0);
});

test('Apple rejects missing, refused and mismatched authorization credentials',async()=>{
  const h=await fixture(),token=await h.sign();
  await assert.rejects(h.adapter.exchange({idToken:token,nonce:h.nonce,codeVerifier:'proof'}));
  await assert.rejects(h.adapter.exchange({code:'single-use-code',nonce:h.nonce,codeVerifier:'proof'}));
  h.setStatus(400);await assert.rejects(h.verify(token));h.setStatus(200);
  for(const claims of [{sub:'different-user'},{nonce:'different-request'},{aud:'other.app'},{email_verified:false}]){
    h.setToken(await h.sign(claims));await assert.rejects(h.verify(token));
  }
  h.setToken('not-a-signed-token');await assert.rejects(h.verify(token));
});

test('Apple is off by default and requires complete sandbox-only configuration',()=>{
  assert.equal(readConfig({}).apple,undefined);
  const settings={BRIDLE_ENV:'sandbox',BRIDLE_APPLE_ENABLED:'true',BRIDLE_DATABASE_URL:'postgres://localhost/bridle_sandbox',
    BRIDLE_OTP_PEPPER:'p'.repeat(32),BRIDLE_APPLE_CLIENT_ID:clientId,BRIDLE_APPLE_TEAM_ID:teamId,BRIDLE_APPLE_KEY_ID:keyId,
    BRIDLE_APPLE_PRIVATE_KEY_PATH:'private/AuthKey.p8',BRIDLE_APPLE_TEST_EMAILS:email};
  assert.equal(readConfig(settings).apple?.clientId,clientId);
  for(const name of ['BRIDLE_DATABASE_URL','BRIDLE_OTP_PEPPER','BRIDLE_APPLE_CLIENT_ID','BRIDLE_APPLE_TEAM_ID',
    'BRIDLE_APPLE_KEY_ID','BRIDLE_APPLE_PRIVATE_KEY_PATH','BRIDLE_APPLE_TEST_EMAILS'])assert.throws(()=>readConfig({...settings,[name]:''}));
  assert.throws(()=>readConfig({...settings,BRIDLE_ENV:'mock',BRIDLE_DATABASE_URL:'postgres://localhost/bridle_mock'}));
  assert.throws(()=>readConfig({BRIDLE_APPLE_ENABLED:'yes'}));
});
