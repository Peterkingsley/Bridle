import assert from 'node:assert/strict';
import { createHmac,randomBytes,randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { approvedKycPolicy,tradeActions,verificationEligibility,verificationStartRestriction,type VerificationSummary,type VerificationState } from '@bridle/domain';
import { createVerification,VerificationError } from '../src/kyc/service.js';
import { createMockVerification,unavailableVerification } from '../src/providers/kyc.js';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { createRegistration } from '../src/auth/registration.js';
import { createMockEmail } from '../src/providers/email.js';
import { createStoredSessions } from '../src/auth/stored-session.js';

const connectionString=process.env.BRIDLE_TEST_DATABASE_URL;
const database={skip:!connectionString&&'Set BRIDLE_TEST_DATABASE_URL to an isolated migrated database.'};
async function harness(){
  const pool=new Pool({connectionString});
  const environment=(await pool.query<{environment:'mock'|'sandbox'}>('SELECT environment FROM bridle.environment_binding')).rows[0]!.environment;
  let clock=Date.now();const secret=randomBytes(32).toString('hex'),pepper=randomBytes(32).toString('hex');
  const registration=createRegistration(pool,{environment,pepper,code:()=> '123456',email:createMockEmail(),now:()=>clock});
  async function person(){
    const started=await registration.start({fullName:'Test Identity',email:'kyc-'+randomUUID()+'@example.test',password:'a secure fixture phrase'},randomUUID());
    assert.ok(started.ok);const result=await registration.verify(started.value.challengeToken,'123456');assert.ok(result.ok);return result.value;
  }
  const first=await person(),stranger=await person();
  const adapter=createMockVerification(secret,()=>clock);
  const service=createVerification(pool,{environment,adapter,testTradePolicy:true,now:()=>clock});
  const app=createApp(readConfig({BRIDLE_ENV:environment,BRIDLE_WEB_ORIGIN:'http://localhost:8083'}),
    {verification:service,sessions:createStoredSessions(pool,environment)});
  const headers={authorization:'Bearer '+first.sessionToken},other={authorization:'Bearer '+stranger.sessionToken};
  const signed=(body:string,at=clock)=>{const timestamp=String(Math.floor(at/1000));return {'content-type':'application/json',
    'x-bridle-mock-timestamp':timestamp,'x-bridle-mock-signature':createHmac('sha256',secret).update(timestamp+'.'+body).digest('hex')};};
  const event=(sessionId:string,state:VerificationState,sequence:number,eventId=randomUUID())=>JSON.stringify({eventId,sessionId,state,sequence});
  const deliver=(body:string)=>app.inject({method:'POST',url:'/v1/kyc/provider/callback',payload:body,headers:signed(body)});
  const request=(url:string,payload:Record<string,unknown>={},auth:Record<string,string>=headers)=>app.inject({method:'POST',url,headers:auth,payload});
  return {pool,environment,first,stranger,service,app,headers,other,adapter,signed,event,deliver,request,
    advance:(ms:number)=>{clock+=ms;},close:async()=>{await app.close();await pool.end();}};
}

test('KYC cannot be enabled as a real Smile ID integration or run fixtures for normal sandbox users',()=>{
  assert.equal(readConfig({}).kyc.mode,'unavailable');
  assert.throws(()=>readConfig({BRIDLE_KYC_MODE:'smile_id'}));
  assert.throws(()=>readConfig({BRIDLE_ENV:'sandbox',BRIDLE_KYC_MODE:'mock'}));
  assert.throws(()=>readConfig({BRIDLE_KYC_TEST_TRADE_POLICY:'true'}));
  for(const state of ['unverified','started','pending','needs_action','rejected','unavailable'] as const){
    assert.equal(verificationEligibility(state,'mock',true).allowed,false);
  }
  assert.equal(verificationEligibility('verified','unavailable',true).allowed,false);
  assert.equal(verificationEligibility('verified','mock',false).allowed,false);
});

test('KYC routes require a real session, enforce ownership/closed schemas and serialize concurrent starts',database,async()=>{
  const h=await harness();try{
    assert.equal((await h.app.inject('/v1/kyc')).statusCode,401);
    assert.equal((await h.request('/v1/kyc/sessions',{kycStatus:'verified'})).statusCode,400);
    const started=await Promise.all([h.request('/v1/kyc/sessions'),h.request('/v1/kyc/sessions')]);
    assert.ok(started.every(r=>r.statusCode===200));const id=started[0]!.json<VerificationSummary>().session!.id;
    assert.equal(started[1]!.json<VerificationSummary>().session!.id,id);
    assert.equal((await h.request('/v1/kyc/sessions/'+id+'/resume',{},h.other)).statusCode,404);
    assert.equal((await h.request('/v1/kyc/sessions/'+id+'/submit',{},h.other)).statusCode,404);
    assert.equal((await h.request('/v1/kyc/sessions/'+id+'/cancel',{},h.other)).statusCode,404);
    assert.equal((await h.request('/v1/kyc/sessions',{}, {...h.headers,origin:'https://evil.test'})).statusCode,403);
    assert.equal((await h.request('/v1/kyc/sessions/'+id+'/submit',{state:'verified'})).statusCode,400);
    assert.equal((await h.request('/v1/kyc/sessions/'+id+'/submit')).json().state,'pending');
    assert.equal((await h.request('/v1/kyc/sessions')).statusCode,409);
    for(const action of tradeActions){
      const gate=await h.request('/v1/trade/eligibility',{action});assert.equal(gate.json().allowed,false);
      let wrote=false;
      await assert.rejects(h.service.withTradeEligibility(h.first.userId,action,async()=>{wrote=true;}),VerificationError);
      assert.equal(wrote,false);
    }
    assert.equal((await h.app.inject({url:'/v1/kyc',headers:h.headers})).headers['cache-control'],'no-store');
  }finally{await h.close();}
});

test('only signed callbacks approve the intended account once; duplicate, old and terminal events cannot override it',database,async()=>{
  const h=await harness();try{
    const id=(await h.request('/v1/kyc/sessions')).json<VerificationSummary>().session!.id;
    const body=h.event(id,'pending',2);
    assert.equal((await h.app.inject({method:'POST',url:'/v1/kyc/provider/callback',headers:{'content-type':'application/json'},payload:body})).statusCode,400);
    const stale=h.signed(body,Date.now()-600000);
    assert.equal((await h.app.inject({method:'POST',url:'/v1/kyc/provider/callback',headers:stale,payload:body})).statusCode,400);
    assert.equal((await h.deliver(body)).json().applied,true);
    assert.equal((await h.deliver(body)).json().applied,false);
    assert.equal((await h.deliver(h.event(id,'verified',1))).json().applied,false);
    const approved=h.event(id,'verified',3);
    const responses=await Promise.all([h.deliver(approved),h.deliver(approved)]);
    assert.equal(responses.filter(r=>r.json().applied).length,1);
    assert.equal((await h.deliver(h.event(id,'rejected',4))).json().applied,false);
    const own=await h.service.status(h.first.userId),other=await h.service.status(h.stranger.userId);
    assert.equal(own.state,'verified');assert.equal(own.eligibility.allowed,true);assert.equal(other.state,'unverified');
    for(const action of tradeActions)assert.equal(await h.service.withTradeEligibility(h.first.userId,action,async()=> 'guarded-work'),'guarded-work');
    const disabled=createVerification(h.pool,{environment:h.environment,adapter:h.adapter,testTradePolicy:false});
    assert.equal((await disabled.status(h.first.userId)).eligibility.allowed,false);
    const audit=await h.pool.query('SELECT count(*) FROM bridle.kyc_events WHERE environment=$1 AND event_id=$2',[h.environment,JSON.parse(approved).eventId]);
    assert.equal(audit.rows[0].count,'1');
    await assert.rejects(h.pool.query('UPDATE bridle.kyc_events SET applied=false WHERE environment=$1 AND event_id=$2',[h.environment,JSON.parse(approved).eventId]),{code:'23514'});
  }finally{await h.close();}
});

test('expired, canceled and superseded sessions never grant access; review/rejection cannot self-approve',database,async()=>{
  const h=await harness();try{
    const first=(await h.request('/v1/kyc/sessions')).json<VerificationSummary>().session!.id;
    await h.request('/v1/kyc/sessions/'+first+'/cancel');
    assert.equal((await h.deliver(h.event(first,'verified',1))).json().applied,false);
    h.advance(60000);
    const second=(await h.request('/v1/kyc/sessions')).json<VerificationSummary>().session!.id;
    h.advance(600001);assert.equal((await h.service.status(h.first.userId)).state,'needs_action');
    assert.equal((await h.deliver(h.event(second,'verified',1))).json().applied,false);
    const third=(await h.request('/v1/kyc/sessions')).json<VerificationSummary>().session!.id;
    await h.deliver(h.event(third,'needs_action',1));
    h.advance(60000);
    const fourth=(await h.request('/v1/kyc/sessions')).json<VerificationSummary>().session!.id;
    assert.equal((await h.deliver(h.event(third,'verified',2))).json().applied,false);
    await h.deliver(h.event(fourth,'rejected',1));
    assert.equal((await h.service.status(h.first.userId)).state,'rejected');
    assert.equal((await h.request('/v1/kyc/sessions')).statusCode,409);
    assert.equal((await h.deliver(h.event(fourth,'verified',2))).json().applied,false);
    assert.equal((await h.service.status(h.first.userId)).eligibility.allowed,false);
  }finally{await h.close();}
});

test('approved retry windows use exact rolling boundaries and the latest applicable restriction',()=>{
  const at=2000000000000,p=approvedKycPolicy;
  assert.equal(verificationStartRestriction([{issuedAt:at-p.sessionCooldownMs}],at),undefined);
  assert.equal(verificationStartRestriction([{issuedAt:at-1000}],at)?.reason,'session_cooldown');
  const attempts=[0,1,2].map(i=>({issuedAt:at-100000-i,submittedAt:at-100000-i}));
  assert.equal(verificationStartRestriction(attempts,at)?.retryAt,new Date(at-100002+p.submissionWindowMs).toISOString());
  assert.equal(verificationStartRestriction(attempts,at-100002+p.submissionWindowMs),undefined);
});

test('completed submissions persist once, reject a fourth attempt and reopen at the rolling boundary',database,async()=>{
  const h=await harness();try{
    let firstSubmitted=0;
    for(let i=0;i<3;i++){
      const started=await h.request('/v1/kyc/sessions');assert.equal(started.statusCode,200);
      const id=started.json<VerificationSummary>().session!.id;
      const responses=await Promise.all([h.request('/v1/kyc/sessions/'+id+'/submit'),h.request('/v1/kyc/sessions/'+id+'/submit')]);
      assert.ok(responses.every(r=>r.statusCode===200));
      const saved=(await h.pool.query('SELECT submitted_at FROM bridle.kyc_sessions WHERE environment=$1 AND id=$2',[h.environment,id])).rows[0].submitted_at as Date;
      if(i===0)firstSubmitted=saved.getTime();
      await h.deliver(h.event(id,'needs_action',1));
      const again=(await h.pool.query('SELECT submitted_at FROM bridle.kyc_sessions WHERE environment=$1 AND id=$2',[h.environment,id])).rows[0].submitted_at as Date;
      assert.equal(again.getTime(),saved.getTime());h.advance(60000);
    }
    const current=await h.service.status(h.first.userId);assert.equal(current.canStart,false);
    assert.equal(current.startRestriction?.reason,'submission_limit');
    assert.equal(current.startRestriction?.retryAt,new Date(firstSubmitted+86400000).toISOString());
    const blocked=await h.request('/v1/kyc/sessions');assert.equal(blocked.statusCode,429);
    assert.equal(blocked.json().error.retryAt,current.startRestriction?.retryAt);
    // A new service instance observes persisted limits; another owner has its own quota.
    const restarted=createVerification(h.pool,{environment:h.environment,adapter:h.adapter,testTradePolicy:true});
    await assert.rejects(restarted.start(h.first.userId),{code:'ATTEMPT_LIMIT'});
    assert.equal((await h.request('/v1/kyc/sessions',{},h.other)).statusCode,200);
    h.advance(86400000-180000);
    const resumed=await Promise.all([h.request('/v1/kyc/sessions'),h.request('/v1/kyc/sessions')]);
    assert.ok(resumed.every(r=>r.statusCode===200));assert.equal(resumed[0]!.json().session.id,resumed[1]!.json().session.id);
    const count=await h.pool.query('SELECT count(*) FROM bridle.kyc_sessions WHERE environment=$1 AND user_id=$2',[h.environment,h.first.userId]);assert.equal(count.rows[0].count,'4');
  }finally{await h.close();}
});

test('canceled or expired captures do not count as submissions; issuance cooldown and hourly cap still apply',database,async()=>{
  const h=await harness();try{
    for(let i=0;i<5;i++){
      const started=await h.request('/v1/kyc/sessions');assert.equal(started.statusCode,200);const id=started.json().session.id;
      assert.equal((await h.request('/v1/kyc/sessions/'+id+'/resume')).statusCode,200);
      await h.request('/v1/kyc/sessions/'+id+'/cancel');
      assert.equal((await h.request('/v1/kyc/sessions')).statusCode,429);h.advance(60000);
    }
    const status=await h.service.status(h.first.userId);assert.equal(status.startRestriction?.reason,'session_limit');
    const submissions=await h.pool.query('SELECT count(*) FROM bridle.kyc_sessions WHERE environment=$1 AND user_id=$2 AND submitted_at IS NOT NULL',[h.environment,h.first.userId]);assert.equal(submissions.rows[0].count,'0');
    h.advance(3600000-300000);const fresh=(await h.request('/v1/kyc/sessions')).json().session.id;
    h.advance(600000);assert.equal((await h.service.status(h.first.userId)).canStart,true);
    const expired=await h.pool.query('SELECT submitted_at FROM bridle.kyc_sessions WHERE environment=$1 AND id=$2',[h.environment,fresh]);assert.equal(expired.rows[0].submitted_at,null);
    await assert.rejects(h.pool.query('UPDATE bridle.kyc_sessions SET issued_at=now() WHERE environment=$1 AND id=$2',[h.environment,fresh]),{code:'23514'});
  }finally{await h.close();}
});

test('issuance outages consume no persisted attempt, and pending checks remain pending beyond capture expiry',database,async()=>{
  const h=await harness();try{
    const outage=createVerification(h.pool,{environment:h.environment,adapter:{...h.adapter,async issueSession(){throw Error('test outage');}}});
    await assert.rejects(outage.start(h.first.userId));
    const count=await h.pool.query('SELECT count(*) FROM bridle.kyc_sessions WHERE environment=$1 AND user_id=$2',[h.environment,h.first.userId]);assert.equal(count.rows[0].count,'0');
    const id=(await h.request('/v1/kyc/sessions')).json().session.id;await h.request('/v1/kyc/sessions/'+id+'/submit');
    h.advance(86400000);assert.equal((await h.service.status(h.first.userId)).state,'pending');
    assert.equal((await h.request('/v1/kyc/sessions')).statusCode,409);
    assert.equal((await h.deliver(h.event(id,'verified',1))).json().applied,true);
  }finally{await h.close();}
});

test('provider unavailable creates no session, legacy flags cannot bypass policy, and ID artifacts are rejected',database,async()=>{
  const h=await harness();try{
    const unavailable=createVerification(h.pool,{environment:h.environment,adapter:unavailableVerification});
    assert.equal((await unavailable.status(h.first.userId)).state,'unavailable');
    await assert.rejects(unavailable.start(h.first.userId),{code:'PROVIDER_UNAVAILABLE'});
    const count=await h.pool.query('SELECT count(*) FROM bridle.kyc_sessions WHERE environment=$1 AND user_id=$2',[h.environment,h.first.userId]);
    assert.equal(count.rows[0].count,'0');
    await h.pool.query('UPDATE bridle.auth_users SET kyc_status=\'verified\' WHERE environment=$1 AND id=$2',[h.environment,h.first.userId]);
    assert.equal((await h.service.status(h.first.userId)).eligibility.allowed,false);
    const sensitive=JSON.stringify({eventId:randomUUID(),sessionId:randomUUID(),state:'verified',sequence:1,idNumber:'fixture-do-not-store'});
    assert.equal((await h.deliver(sensitive)).statusCode,400);
    assert.equal((await h.deliver(h.event(randomUUID(),'verified',1))).json().applied,false);
  }finally{await h.close();}
});
