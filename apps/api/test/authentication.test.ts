import assert from 'node:assert/strict';
import { randomBytes,randomUUID,createHash } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import type { LoginResult } from '@bridle/domain';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { createRegistration } from '../src/auth/registration.js';
import { createAuthChallenges } from '../src/auth/challenges.js';
import { createAuthentication } from '../src/auth/login.js';
import { createStoredSessions } from '../src/auth/stored-session.js';
import { createSocialAuthentication } from '../src/auth/social.js';
import { createMockEmail } from '../src/providers/email.js';
import { createMockIdentity } from '../src/providers/identity.js';
import type { Result } from '../src/auth/shared.js';
import { createLocalJWKSet,exportJWK,exportPKCS8,generateKeyPair,SignJWT } from 'jose';
import { createGoogleIdentity } from '../src/providers/google.js';
import { createAppleIdentity } from '../src/providers/apple.js';

const connectionString=process.env.BRIDLE_TEST_DATABASE_URL;
const database={skip:!connectionString&&'Set BRIDLE_TEST_DATABASE_URL to a migrated test database.'};
function ok<T>(result:Result<T>):T{assert.ok(result.ok);return result.value;}
async function harness() {
  const pool=new Pool({connectionString});
  const environment=(await pool.query<{environment:'mock'|'sandbox'}>('SELECT environment FROM bridle.environment_binding')).rows[0]!.environment;
  const pepper=randomBytes(32).toString('hex');
  let clock=Date.now(),code='123456',outage=false;
  const delivered:{purpose:string;to:string;code:string}[]=[];
  const email=(purpose:string)=>createMockEmail(async message=>{if(outage)throw new Error('Synthetic outage');delivered.push({purpose,...message});});
  const registration=createRegistration(pool,{environment,pepper,now:()=>clock,code:()=>code,email:email('signup')});
  const challenges=createAuthChallenges(pool,{environment,pepper,now:()=>clock,code:()=>code,
    email:{password_reset:email('password_reset'),login_second_factor:email('login_second_factor')}});
  const auth=createAuthentication(pool,{environment,pepper,challenges,now:()=>clock});
  const config=readConfig({BRIDLE_ENV:environment,BRIDLE_WEB_ORIGIN:'http://localhost:8083'});
  const app=createApp(config,{registration,challenges,auth,sessions:createStoredSessions(pool,environment)});
  const person=()=>({fullName:'Alex Taylor',email:'auth-'+randomUUID()+'@example.test',password:'initial password phrase'});
  async function account() {
    const input=person(),pending=ok(await registration.start(input,randomUUID()));
    return {input,account:ok(await registration.verify(pending.challengeToken,code))};
  }
  const login=async(input:ReturnType<typeof person>)=>{
    const result=ok(await auth.login(input.email,input.password,randomUUID()));assert.equal(result.kind,'authenticated');
    assert.ok(result.kind==='authenticated');return result.account;
  };
  return {pool,environment,app,auth,challenges,registration,account,person,login,delivered,pepper,
    advance:(ms:number)=>{clock+=ms;},setCode:(value:string)=>{code=value;},outage:(value:boolean)=>{outage=value;},now:()=>clock};
}

test('password login, refresh rotation/reuse, logout and owned device revocation enforce the session boundary',database,async()=>{
  const h=await harness();
  try {
    const first=await h.account();
    const invalid=await h.app.inject({method:'POST',url:'/v1/auth/login',payload:{email:first.input.email,password:'wrong password'}});
    const unknown=await h.app.inject({method:'POST',url:'/v1/auth/login',payload:{email:h.person().email,password:'wrong password'}});
    assert.equal(invalid.statusCode,401);assert.equal(unknown.statusCode,401);
    assert.equal(invalid.json().error.code,unknown.json().error.code);
    const active=await h.login(first.input);
    assert.ok(active.sessionToken&&active.refreshToken);
    const stored=(await h.pool.query('SELECT * FROM bridle.auth_sessions WHERE environment=$1 AND token_hash=$2',[h.environment,createHash('sha256').update(active.sessionToken).digest('hex')])).rows[0];
    assert.notEqual(stored.token_hash,active.sessionToken);
    assert.ok(stored.expires_at.getTime()-h.now()<=900000);
    assert.ok(stored.refresh_expires_at.getTime()-h.now()<=604800000);
    await h.pool.query('UPDATE bridle.auth_sessions SET expires_at=now()-interval \'1 second\' WHERE environment=$1 AND id=$2',[h.environment,stored.id]);
    assert.equal((await h.app.inject({url:'/v1/session',headers:{authorization:'Bearer '+active.sessionToken}})).statusCode,401);
    const renewed=ok(await h.auth.refresh(active.refreshToken));
    assert.notEqual(renewed.refreshToken,active.refreshToken);
    assert.equal((await h.app.inject({url:'/v1/session',headers:{authorization:'Bearer '+renewed.sessionToken}})).statusCode,200);
    assert.equal((await h.auth.refresh(active.refreshToken)).ok,false);
    assert.equal((await h.auth.refresh(renewed.refreshToken)).ok,false);
    assert.equal((await h.app.inject({url:'/v1/session',headers:{authorization:'Bearer '+renewed.sessionToken}})).statusCode,401);
    const shared=await h.login(first.input);
    assert.equal((await h.app.inject({method:'POST',url:'/v1/auth/logout',headers:{authorization:'Bearer '+shared.sessionToken},payload:{refreshToken:shared.refreshToken}})).statusCode,204);
    assert.equal((await h.auth.refresh(shared.refreshToken!)).ok,false);
    const owner=await h.login(first.input),stranger=await h.account();
    const ownerSession=(await h.pool.query('SELECT id FROM bridle.auth_sessions WHERE environment=$1 AND token_hash=$2',[h.environment,createHash('sha256').update(owner.sessionToken!).digest('hex')])).rows[0].id;
    assert.equal(await h.auth.revoke(stranger.account.userId,ownerSession),false);
    assert.equal(await h.auth.revoke(owner.userId,ownerSession),true);
    assert.equal((await h.auth.refresh(owner.refreshToken!)).ok,false);
    const racing=await h.login(first.input);
    const attempts=await Promise.all([h.auth.refresh(racing.refreshToken!),h.auth.refresh(racing.refreshToken!)]);
    assert.equal(attempts.filter(result=>result.ok).length,1);
    const issued=attempts.find(result=>result.ok);assert.ok(issued?.ok);
    assert.equal((await h.auth.refresh(issued.value.refreshToken)).ok,false);
    const expired=await h.login(first.input);h.advance(604800001);
    assert.equal((await h.auth.refresh(expired.refreshToken!)).ok,false);
  } finally {await h.app.close();await h.pool.end();}
});

test('browser sessions keep both credentials HttpOnly, renew after expiry and reject cross-origin mutation',database,async()=>{
  const h=await harness();
  try {
    const {input}=await h.account();
    const login=await h.app.inject({method:'POST',url:'/v1/auth/login',headers:{origin:'http://localhost:8083'},payload:input});
    // Strict request schemas reject fields from an unrelated flow.
    assert.equal(login.statusCode,400);
    const valid=await h.app.inject({method:'POST',url:'/v1/auth/login',headers:{origin:'http://localhost:8083'},payload:{email:input.email,password:input.password}});
    assert.equal(valid.statusCode,200);assert.equal(valid.json<LoginResult>().kind,'authenticated');
    assert.equal(JSON.stringify(valid.json()).includes('sessionToken'),false);
    assert.equal(JSON.stringify(valid.json()).includes('refreshToken'),false);
    const cookies=valid.headers['set-cookie'];assert.ok(Array.isArray(cookies));
    assert.ok(cookies.every(cookie=>cookie.includes('HttpOnly; SameSite=Strict')));
    const cookie=cookies.map(value=>value.split(';')[0]).join('; ');
    const renewed=await h.app.inject({method:'POST',url:'/v1/auth/refresh',headers:{origin:'http://localhost:8083',cookie},payload:{}});
    assert.equal(renewed.statusCode,204);assert.ok(renewed.headers['set-cookie']);
    assert.equal((await h.app.inject({method:'POST',url:'/v1/auth/logout',headers:{origin:'https://attacker.example',cookie},payload:{}})).statusCode,403);
    const next=(renewed.headers['set-cookie'] as string[]).map(value=>value.split(';')[0]).join('; ');
    const devices=await h.app.inject({url:'/v1/auth/sessions',headers:{cookie:next}});
    assert.equal(devices.statusCode,200);assert.ok(devices.json().devices.some((device:{current:boolean})=>device.current));
    assert.equal((await h.app.inject({method:'POST',url:'/v1/auth/logout',headers:{origin:'http://localhost:8083',cookie:next},payload:{}})).statusCode,204);
    assert.equal((await h.app.inject({url:'/v1/session',headers:{cookie:next}})).statusCode,401);
  }finally{await h.app.close();await h.pool.end();}
});

test('enabled email two-step creates no session until the purpose-bound code succeeds once',database,async()=>{
  const h=await harness();
  try {
    const {input,account}=await h.account();
    await h.pool.query('UPDATE bridle.auth_users SET second_factor_enabled=true WHERE environment=$1 AND id=$2',[h.environment,account.userId]);
    const before=(await h.pool.query('SELECT count(*) FROM bridle.auth_sessions WHERE environment=$1 AND user_id=$2',[h.environment,account.userId])).rows[0].count;
    const result=ok(await h.auth.login(input.email,input.password,randomUUID()));assert.ok(result.kind==='email_code');
    const after=(await h.pool.query('SELECT count(*) FROM bridle.auth_sessions WHERE environment=$1 AND user_id=$2',[h.environment,account.userId])).rows[0].count;
    assert.equal(before,after);
    assert.equal((await h.challenges.verify('password_reset',result.pending.challengeToken,'123456')).ok,false);
    assert.equal((await h.challenges.verify('login_second_factor',result.pending.challengeToken,'999999')).ok,false);
    const verified=ok(await h.challenges.verify('login_second_factor',result.pending.challengeToken,'123456'));
    assert.ok('account' in verified);assert.equal(verified.account.userId,account.userId);
    assert.equal((await h.challenges.verify('login_second_factor',result.pending.challengeToken,'123456')).ok,false);
    const browser=await h.app.inject({method:'POST',url:'/v1/auth/login',headers:{origin:'http://localhost:8083',authorization:'Bearer '+verified.account.sessionToken},payload:{email:input.email,password:input.password}});
    assert.equal(browser.json().kind,'email_code');
    assert.ok((browser.headers['set-cookie'] as string[]).every(cookie=>cookie.includes('Max-Age=0')));
    assert.equal((await h.auth.refresh(verified.account.refreshToken)).ok,false);
  }finally{await h.app.close();await h.pool.end();}
});

test('recovery is generic, purpose-bound, single-use and revokes every prior session without signing in',database,async()=>{
  const h=await harness();
  try {
    const {input,account}=await h.account(),other=await h.login(input);
    const pending=ok(await h.auth.requestReset(input.email,randomUUID()));
    const absent=ok(await h.auth.requestReset(h.person().email,randomUUID()));
    assert.deepEqual(Object.keys(pending).sort(),Object.keys(absent).sort());
    assert.equal((await h.challenges.verify('password_reset',absent.challengeToken,'123456')).ok,false);
    assert.equal((await h.registration.verify(pending.challengeToken,'123456')).ok,false);
    const proof=ok(await h.challenges.verify('password_reset',pending.challengeToken,'123456'));assert.ok('resetToken' in proof);
    assert.equal((await h.challenges.verify('password_reset',pending.challengeToken,'123456')).ok,false);
    const body={resetToken:proof.resetToken,password:'new password phrase'};
    assert.equal((await h.app.inject({method:'POST',url:'/v1/auth/recovery/reset',payload:body})).statusCode,204);
    assert.equal((await h.challenges.reset(proof.resetToken,'another password')).ok,false);
    assert.equal((await h.auth.refresh(account.refreshToken)).ok,false);
    assert.equal((await h.auth.refresh(other.refreshToken!)).ok,false);
    assert.equal((await h.app.inject({url:'/v1/session',headers:{authorization:'Bearer '+other.sessionToken}})).statusCode,401);
    assert.equal((await h.auth.login(input.email,input.password,randomUUID())).ok,false);
    assert.equal((await h.auth.login(input.email,body.password,randomUUID())).ok,true);
  }finally{await h.app.close();await h.pool.end();}
});

test('recovery handles expiry, replacement, resend races, limits, cancellation and provider outages',database,async()=>{
  const h=await harness();
  try {
    const {input}=await h.account();
    const first=ok(await h.auth.requestReset(input.email,randomUUID()));
    h.advance(600001);
    const expired=await h.challenges.verify('password_reset',first.challengeToken,'123456');assert.ok(!expired.ok&&expired.code==='EXPIRED_CODE');
    h.setCode('654321');
    const resends=await Promise.all([h.challenges.resend('password_reset',first.challengeToken,randomUUID()),h.challenges.resend('password_reset',first.challengeToken,randomUUID())]);
    assert.equal(resends.filter(result=>result.ok).length,1);
    assert.equal((await h.challenges.verify('password_reset',first.challengeToken,'123456')).ok,false);
    for(let i=0;i<4;i++)await h.challenges.verify('password_reset',first.challengeToken,'000000');
    const locked=await h.challenges.verify('password_reset',first.challengeToken,'654321');assert.ok(!locked.ok&&locked.code==='TOO_MANY_ATTEMPTS');
    h.advance(61000);assert.ok((await h.challenges.resend('password_reset',first.challengeToken,randomUUID())).ok);
    const newer=ok(await h.auth.requestReset(input.email,randomUUID()));
    assert.equal((await h.challenges.resume('password_reset',first.challengeToken)).ok,false);
    await h.challenges.cancel('password_reset',newer.challengeToken);
    assert.equal((await h.challenges.verify('password_reset',newer.challengeToken,'654321')).ok,false);
    h.outage(true);
    const known=await h.auth.requestReset(input.email,randomUUID()),unknown=await h.auth.requestReset(h.person().email,randomUUID());
    assert.ok(!known.ok&&!unknown.ok&&known.code===unknown.code&&known.code==='SERVICE_UNAVAILABLE');
  }finally{await h.app.close();await h.pool.end();}
});

test('Google/Apple identity contracts bind state/PKCE, preserve relay profile and forbid email-based account merging',database,async()=>{
  const h=await harness();
  try {
    const google={subject:randomUUID(),email:h.person().email,emailVerified:true,fullName:'Google Trader'};
    const apple={subject:randomUUID(),email:randomUUID()+'@privaterelay.appleid.com',emailVerified:true,fullName:'Apple Trader',privateRelay:true};
    const adapters={google:createMockIdentity('google',{code:'google-code',identity:google}),apple:createMockIdentity('apple',{code:'apple-code',identity:apple})};
    const service=createSocialAuthentication(h.pool,{environment:h.environment,pepper:h.pepper,challenges:h.challenges,now:h.now,adapters});
    const verifier=randomBytes(48).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url');
    const begin=async(provider:'google'|'apple')=>ok(await service.start(provider,'signup',challenge,randomUUID()));
    const first=await begin('google');
    const input={provider:'google' as const,challengeToken:first.challengeToken,state:first.state,code:'google-code',codeVerifier:verifier};
    assert.equal((await service.complete({...input,state:'0'.repeat(64)},randomUUID())).ok,false);
    assert.equal((await service.complete({...input,codeVerifier:'a'.repeat(43)},randomUUID())).ok,false);
    const signed=ok(await service.complete(input,randomUUID()));assert.ok(signed.kind==='authenticated'&&signed.account.newAccount);
    assert.equal((await service.complete(input,randomUUID())).ok,false);
    const second=await begin('apple');
    const appleInput={provider:'apple' as const,challengeToken:second.challengeToken,state:second.state,code:'apple-code',codeVerifier:verifier};
    const appleSigned=ok(await service.complete(appleInput,randomUUID()));assert.ok(appleSigned.kind==='authenticated');
    const identity=(await h.pool.query('SELECT * FROM bridle.auth_identities WHERE environment=$1 AND provider=\'apple\' AND subject=$2',[h.environment,apple.subject])).rows[0];
    assert.equal(identity.private_relay,true);assert.equal(identity.email,apple.email);
    const appleUser=appleSigned.account.userId;delete (apple as {fullName?:string}).fullName;
    const again=await begin('apple');
    const restored=ok(await service.complete({...appleInput,challengeToken:again.challengeToken,state:again.state},randomUUID()));
    assert.ok(restored.kind==='authenticated');assert.equal(restored.account.fullName,'Apple Trader');assert.equal(restored.account.userId,appleUser);
    const reset=ok(await h.auth.requestReset(apple.email,randomUUID()));
    assert.equal((await h.challenges.verify('password_reset',reset.challengeToken,'123456')).ok,false);
    const collision=await h.account();google.subject=randomUUID();google.email=collision.input.email;
    const conflict=await begin('google');
    const merged=await service.complete({...input,challengeToken:conflict.challengeToken,state:conflict.state},randomUUID());
    assert.ok(!merged.ok&&merged.code==='ACCOUNT_LINK_REQUIRED');
    google.emailVerified=false;google.email=h.person().email;
    const untrusted=await begin('google');
    assert.equal((await service.complete({...input,challengeToken:untrusted.challengeToken,state:untrusted.state},randomUUID())).ok,false);
    const cancelled=await begin('apple');await service.cancel(cancelled.challengeToken);
    assert.equal((await service.complete({...appleInput,challengeToken:cancelled.challengeToken,state:cancelled.state},randomUUID())).ok,false);
    const expired=await begin('apple');h.advance(600001);
    assert.equal((await service.complete({...appleInput,challengeToken:expired.challengeToken,state:expired.state},randomUUID())).ok,false);
    assert.deepEqual((await h.app.inject({url:'/v1/auth/providers'})).json(),{google:false,apple:false});
  }finally{await h.app.close();await h.pool.end();}
});

test('signed Google ID tokens pass the bound native route, prevent replay and honor existing accounts and second steps',database,async()=>{
  const h=await harness();
  const {privateKey,publicKey}=await generateKeyPair('RS256'),jwk=await exportJWK(publicKey);
  const googleEmail=h.person().email,web='123-web.apps.googleusercontent.com',native='123-native.apps.googleusercontent.com';
  const existing=await h.account();
  const adapter=createGoogleIdentity({webClientId:web,nativeClientIds:[native],testEmails:[googleEmail,existing.input.email],
    now:h.now,keys:createLocalJWKSet({keys:[{...jwk,kid:'local-google-fixture',alg:'RS256'}]})});
  const service=createSocialAuthentication(h.pool,{environment:h.environment,pepper:h.pepper,challenges:h.challenges,now:h.now,adapters:{google:adapter}});
  const app=createApp(readConfig({BRIDLE_ENV:h.environment,BRIDLE_WEB_ORIGIN:'http://localhost:8083'}),
    {social:service,auth:h.auth,sessions:createStoredSessions(h.pool,h.environment)});
  const verifier=randomBytes(48).toString('base64url'),codeChallenge=createHash('sha256').update(verifier).digest('base64url');
  async function begin(){
    const response=await app.inject({method:'POST',url:'/v1/auth/social/start',payload:{provider:'google',intent:'login',codeChallenge}});
    assert.equal(response.statusCode,200);return response.json() as {challengeToken:string;state:string;nonce:string;credentialType:string};
  }
  async function payload(pending:Awaited<ReturnType<typeof begin>>,email=googleEmail,subject='google-'+googleEmail){
    const iat=Math.floor(h.now()/1000);
    const idToken=await new SignJWT({email,email_verified:true,name:'Google Test',nonce:pending.nonce,azp:native})
      .setIssuer('https://accounts.google.com').setAudience(web).setSubject(subject).setIssuedAt(iat).setExpirationTime(iat+3600)
      .setProtectedHeader({alg:'RS256',kid:'local-google-fixture'}).sign(privateKey);
    return {provider:'google',challengeToken:pending.challengeToken,state:pending.state,idToken,codeVerifier:verifier};
  }
  try{
    assert.deepEqual((await app.inject('/v1/auth/providers')).json(),{google:true,apple:false});
    const pending=await begin();assert.equal(pending.credentialType,'id_token');
    const body=await payload(pending);
    assert.equal((await app.inject({method:'POST',url:'/v1/auth/social/complete',payload:{...body,code:'ambiguous'}})).statusCode,400);
    const response=await app.inject({method:'POST',url:'/v1/auth/social/complete',payload:body,
      headers:{authorization:'Bearer '+existing.account.sessionToken}});
    assert.equal(response.statusCode,200);const account=response.json().account;
    assert.equal(account.newAccount,true);assert.equal(account.emailVerified,true);assert.ok(account.refreshToken);
    assert.equal((await app.inject({method:'POST',url:'/v1/auth/social/complete',payload:body})).json().error.code,'INVALID_CALLBACK');
    assert.equal((await h.auth.refresh(existing.account.refreshToken!)).ok,false);
    const duplicate=await begin();
    const conflict=await app.inject({method:'POST',url:'/v1/auth/social/complete',payload:await payload(duplicate,existing.input.email,'different-subject')});
    assert.equal(conflict.json().error.code,'ACCOUNT_LINK_REQUIRED');
    await h.pool.query('UPDATE bridle.auth_users SET second_factor_enabled=true WHERE environment=$1 AND id=$2',[h.environment,account.userId]);
    const second=await begin();
    const gated=await app.inject({method:'POST',url:'/v1/auth/social/complete',payload:await payload(second),headers:{origin:'http://localhost:8083'}});
    assert.equal(gated.json().kind,'email_code');assert.equal(gated.json().account,undefined);
    assert.ok(String(gated.headers['set-cookie']).includes('Max-Age=0'));
    const swapped=await begin();
    const wrongNonce={...await payload(swapped),idToken:body.idToken};
    assert.equal((await app.inject({method:'POST',url:'/v1/auth/social/complete',payload:wrongNonce})).json().error.code,'INVALID_CALLBACK');
  }finally{await app.close();await h.app.close();await h.pool.end();}
});

test('signed Apple credentials bind the native route, preserve returning names, reject linking and enforce second steps',database,async()=>{
  const h=await harness(),appleKey=await generateKeyPair('RS256'),clientKey=await generateKeyPair('ES256',{extractable:true});
  const jwk=await exportJWK(appleKey.publicKey),email=h.person().email,existing=await h.account();
  const clientId='com.bridle.app.sandbox';let exchangeToken='';
  const adapter=await createAppleIdentity({clientId,teamId:'ABCDEFGHIJ',keyId:'1234567890',
    privateKey:await exportPKCS8(clientKey.privateKey),testEmails:[email,existing.input.email],now:h.now,
    keys:createLocalJWKSet({keys:[{...jwk,kid:'local-apple-fixture',alg:'RS256'}]}),
    fetcher:async()=>new Response(JSON.stringify({id_token:exchangeToken}),{status:200})});
  const social=createSocialAuthentication(h.pool,{environment:h.environment,pepper:h.pepper,challenges:h.challenges,now:h.now,adapters:{apple:adapter}});
  const app=createApp(readConfig({BRIDLE_ENV:h.environment,BRIDLE_WEB_ORIGIN:'http://localhost:8083'}),
    {social,auth:h.auth,sessions:createStoredSessions(h.pool,h.environment)});
  const verifier=randomBytes(48).toString('base64url'),codeChallenge=createHash('sha256').update(verifier).digest('base64url');
  async function begin(){
    const response=await app.inject({method:'POST',url:'/v1/auth/social/start',payload:{provider:'apple',intent:'login',codeChallenge}});
    assert.equal(response.statusCode,200);assert.equal(response.json().credentialType,'apple_native');
    return response.json() as {challengeToken:string;state:string;nonce:string};
  }
  async function payload(pending:Awaited<ReturnType<typeof begin>>,address=email,subject='apple-'+email){
    const iat=Math.floor(h.now()/1000);
    const token=await new SignJWT({email:address,email_verified:'true',is_private_email:'true',nonce:pending.nonce})
      .setIssuer('https://appleid.apple.com').setAudience(clientId).setSubject(subject).setIssuedAt(iat).setExpirationTime(iat+600)
      .setProtectedHeader({alg:'RS256',kid:'local-apple-fixture'}).sign(appleKey.privateKey);
    exchangeToken=token;
    return {provider:'apple',challengeToken:pending.challengeToken,state:pending.state,idToken:token,code:'apple-code',codeVerifier:verifier};
  }
  try{
    assert.deepEqual((await app.inject('/v1/auth/providers')).json(),{google:false,apple:true});
    const first=await begin(),body={...await payload(first),fullName:'Apple First Name'};
    const submit=(value:object)=>app.inject({method:'POST',url:'/v1/auth/social/complete',payload:value});
    assert.equal((await submit({...body,codeVerifier:'x'.repeat(64)})).json().error.code,'INVALID_CALLBACK');
    assert.equal((await submit({...body,state:'d'.repeat(64)})).json().error.code,'INVALID_CALLBACK');
    const response=await submit(body);assert.equal(response.statusCode,200);const account=response.json().account;
    assert.equal(account.newAccount,true);assert.equal(account.fullName,'Apple First Name');assert.ok(account.sessionToken);
    assert.equal((await submit(body)).json().error.code,'INVALID_CALLBACK');
    const stored=(await h.pool.query('SELECT private_relay,email FROM bridle.auth_identities WHERE environment=$1 AND user_id=$2',[h.environment,account.userId])).rows[0];
    assert.equal(stored.private_relay,true);assert.equal(stored.email,email);
    const returning=await begin(),restored=await submit(await payload(returning));
    assert.equal(restored.statusCode,200);assert.equal(restored.json().account.userId,account.userId);
    assert.equal(restored.json().account.fullName,'Apple First Name');assert.equal(restored.json().account.newAccount,false);
    const collision=await begin();
    assert.equal((await submit(await payload(collision,existing.input.email,'another-apple-subject'))).json().error.code,'ACCOUNT_LINK_REQUIRED');
    const swapped=await begin();
    assert.equal((await submit({...await payload(swapped),idToken:body.idToken})).json().error.code,'INVALID_CALLBACK');
    const canceled=await begin();await social.cancel(canceled.challengeToken);
    assert.equal((await submit(await payload(canceled))).json().error.code,'INVALID_CALLBACK');
    await h.pool.query('UPDATE bridle.auth_users SET second_factor_enabled=true WHERE environment=$1 AND id=$2',[h.environment,account.userId]);
    const second=await begin(),gated=await submit(await payload(second));
    assert.equal(gated.json().kind,'email_code');assert.equal(gated.json().account,undefined);
    const verified=ok(await h.challenges.verify('login_second_factor',gated.json().pending.challengeToken,'123456'));
    assert.ok('account' in verified);assert.equal(verified.account.userId,account.userId);
  }finally{await app.close();await h.app.close();await h.pool.end();}
});
