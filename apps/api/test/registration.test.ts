import assert from 'node:assert/strict';
import { randomBytes,randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { verify } from 'argon2';
import { signupValidation, type PendingSignup } from '@bridle/domain';
import { createRegistration } from '../src/auth/registration.js';
import { createMockEmail,createResendEmail } from '../src/providers/email.js';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { createStoredSessions } from '../src/auth/stored-session.js';

test('signup feedback matches the approved field errors and permits pasted Unicode passwords',()=>{
  assert.deepEqual(signupValidation({fullName:'',email:'bad',password:'short'}),{
    fullName:'Enter your full name.',email:'Enter a valid email address.',password:'Use at least 8 characters.',
  });
  assert.deepEqual(signupValidation({fullName:'Alex Taylor',email:' Alex@example.test ',password:' 🔒pass word '}),{});
});

test('Resend payload uses a published template, idempotency key and configured test recipient',async()=>{
  const originalFetch=globalThis.fetch;
  const email=createResendEmail({apiKey:'synthetic-test-key',from:'Bridle <onboarding@resend.dev>',templateId:'bridle-email-verification',recipients:['tester@example.test']});
  let requests=0;
  try {
    globalThis.fetch=async(url,request)=>{
      requests++;
      assert.equal(url,'https://api.resend.com/emails');
      assert.equal((request?.headers as Record<string,string>)['Idempotency-Key'],'sandbox/test/1');
      const payload=JSON.parse(request?.body as string);
      assert.deepEqual(payload.template,{id:'bridle-email-verification',variables:{CODE:'123456',EXPIRES_MINUTES:10}});
      assert.equal(payload.html,undefined);
      return new Response('{}',{status:200});
    };
    await email.send({to:'tester@example.test',code:'123456',idempotencyKey:'sandbox/test/1'});
    await assert.rejects(email.send({to:'other@example.test',code:'123456',idempotencyKey:'sandbox/test/2'}));
    assert.equal(requests,1);
  } finally { globalThis.fetch=originalFetch; }
});

const connectionString=process.env.BRIDLE_TEST_DATABASE_URL;
test('registration, OTP limits, sessions, duplicate privacy and concurrent verification use durable records',{
  skip:!connectionString&&'Set BRIDLE_TEST_DATABASE_URL to a migrated disposable Bridle database.',
},async()=>{
  const pool=new Pool({connectionString});
  const environment=(await pool.query<{environment:'mock'|'sandbox'}>('SELECT environment FROM bridle.environment_binding')).rows[0]!.environment;
  const pepper=randomBytes(32).toString('hex');
  let clock=Date.now();
  let nextCode='123456';
  let deliveryFails=false;
  const messages:{to:string;code:string;idempotencyKey:string}[]=[];
  const service=createRegistration(pool,{
    environment,pepper,now:()=>clock,code:()=>nextCode,
    email:createMockEmail(async message=>{
      if(deliveryFails)throw new Error('Synthetic mail outage');
      messages.push(message);
    }),
  });
  const input=()=>({fullName:'Alex Taylor',email:'test-'+randomUUID()+'@example.test',password:'correct horse battery staple'});
  async function start() {
    const person=input();
    const result=await service.start(person,randomUUID());
    assert.ok(result.ok);
    return {person,pending:result.value};
  }
  const config=readConfig({BRIDLE_ENV:environment,BRIDLE_WEB_ORIGIN:'http://localhost:8083'});
  const app=createApp(config,{registration:service,sessions:createStoredSessions(pool,environment)});
  try {
    const {person,pending}=await start();
    assert.equal(pending.emailMasked,'t***@example.test');
    const stored=(await pool.query('SELECT * FROM bridle.signup_challenges WHERE token_hash IS NOT NULL AND email=$1',[person.email])).rows[0];
    assert.notEqual(stored.token_hash,pending.challengeToken);
    assert.notEqual(stored.code_digest,nextCode);
    assert.equal(await verify(stored.password_hash,person.password),true);
    assert.equal((await pool.query('SELECT * FROM bridle.auth_users WHERE email=$1',[person.email])).rowCount,0);
    assert.deepEqual(await service.verify(pending.challengeToken,'000000'),{ok:false,code:'INVALID_CODE',retryAfter:undefined});
    assert.equal((await service.resend(pending.challengeToken,randomUUID())).ok,false);
    clock+=61000;nextCode='654321';
    const resend=await Promise.all([service.resend(pending.challengeToken,randomUUID()),service.resend(pending.challengeToken,randomUUID())]);
    assert.equal(resend.filter(result=>result.ok).length,1);
    assert.equal(messages.filter(message=>message.to===person.email).length,2);
    assert.equal((await service.verify(pending.challengeToken,'123456')).ok,false);
    const concurrent=await Promise.all([service.verify(pending.challengeToken,nextCode),service.verify(pending.challengeToken,nextCode)]);
    const success=concurrent.find(result=>result.ok);
    assert.ok(success?.ok);
    assert.equal(concurrent.filter(result=>result.ok).length,1);
    assert.equal((await service.verify(pending.challengeToken,nextCode)).ok,false);
    const session=await app.inject({url:'/v1/session',headers:{authorization:'Bearer '+success.value.sessionToken}});
    assert.equal(session.json().emailVerified,true);
    assert.equal(session.json().kycStatus,'unverified');
    assert.equal((await app.inject({url:'/v1/session',headers:{'x-user-id':success.value.userId}})).statusCode,401);
    const duplicate=await service.start({...person,email:person.email.toUpperCase()},randomUUID());
    assert.ok(duplicate.ok);
    assert.deepEqual(Object.keys(duplicate.value).sort(),Object.keys(pending).sort());
    assert.equal((await service.verify(duplicate.value.challengeToken,nextCode)).ok,false);
    assert.equal((await pool.query('SELECT * FROM bridle.auth_users WHERE email=$1',[person.email])).rowCount,1);

    const locked=await start();
    for(let i=0;i<5;i++){
      const attempt=await service.verify(locked.pending.challengeToken,'111111');
      assert.equal(attempt.ok,false);
    }
    assert.equal((await service.verify(locked.pending.challengeToken,nextCode)).ok,false);
    const expired=await start();clock+=600001;
    const expiry=await service.verify(expired.pending.challengeToken,nextCode);
    assert.ok(!expiry.ok&&expiry.code==='EXPIRED_CODE');
    assert.equal((await service.resend(expired.pending.challengeToken,randomUUID())).ok,true);
    await service.cancel(expired.pending.challengeToken);
    assert.equal((await service.verify(expired.pending.challengeToken,nextCode)).ok,false);

    const replaced=await start();
    const replacement=await service.start(replaced.person,randomUUID());
    assert.ok(replacement.ok);
    assert.equal((await service.verify(replaced.pending.challengeToken,nextCode)).ok,false);
    const capped=await start();
    for(let i=0;i<4;i++){
      clock+=61000;
      assert.ok((await service.resend(capped.pending.challengeToken,randomUUID())).ok);
    }
    clock+=61000;
    const closed=await service.resend(capped.pending.challengeToken,randomUUID());
    assert.ok(!closed.ok&&closed.code==='CHALLENGE_CLOSED');
    assert.equal((await service.verify(capped.pending.challengeToken,nextCode)).ok,false);
    deliveryFails=true;
    const unavailable=await service.start(input(),randomUUID());
    assert.ok(!unavailable.ok&&unavailable.code==='SERVICE_UNAVAILABLE');
    deliveryFails=false;

    const browserInput=input();
    const registration=await app.inject({method:'POST',url:'/v1/auth/signup',headers:{origin:config.webOrigin!},payload:browserInput});
    assert.equal(registration.statusCode,202);
    const browserPending=registration.json<PendingSignup>();
    const verified=await app.inject({method:'POST',url:'/v1/auth/signup/verify',headers:{origin:config.webOrigin!},
      payload:{challengeToken:browserPending.challengeToken,code:nextCode}});
    assert.equal(verified.statusCode,200);
    assert.equal(verified.json().sessionToken,undefined);
    const cookie=String(verified.headers['set-cookie']);
    assert.match(cookie,/HttpOnly; SameSite=Strict/);
    assert.equal((await app.inject({url:'/v1/session',headers:{cookie:cookie.split(';')[0]!}})).statusCode,200);
    const unknown=await app.inject({method:'POST',url:'/v1/auth/signup/verify',payload:{challengeToken:'0'.repeat(64),code:nextCode,paid:true}});
    assert.equal(unknown.statusCode,400);
    assert.equal((await app.inject({method:'POST',url:'/v1/auth/signup',headers:{origin:'https://untrusted.example'},payload:input()})).statusCode,403);
    const limited=await start();
    for(let i=0;i<9;i++)assert.ok((await service.start(limited.person,randomUUID())).ok);
    const limit=await service.start(limited.person,randomUUID());
    assert.ok(!limit.ok&&limit.code==='RATE_LIMITED');
  } finally {
    await app.close();
    // These are synthetic accounts in the disposable integration database.
    await pool.end();
  }
});
