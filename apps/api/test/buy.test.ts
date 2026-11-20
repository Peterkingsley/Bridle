import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHmac,randomBytes,randomUUID} from 'node:crypto';
import {Pool} from 'pg';
import {createApp} from '../src/app.js';
import {readConfig} from '../src/config.js';
import {createRegistration} from '../src/auth/registration.js';
import {createStoredSessions} from '../src/auth/stored-session.js';
import {createMockEmail} from '../src/providers/email.js';
import {createVerification} from '../src/kyc/service.js';
import {createMockVerification,unavailableVerification} from '../src/providers/kyc.js';
import {createBuy} from '../src/buy/service.js';
import {mockBuy,unavailableBuy,type BuyAdapter} from '../src/providers/buy.js';
import {createBanks} from '../src/banks/service.js';
import {mockBankAdapter,unavailableBanks} from '../src/providers/banks.js';
import type {BuyDraft} from '@bridle/domain';
const database={skip:!process.env.BRIDLE_TEST_DATABASE_URL};
async function harness(adapter:BuyAdapter=mockBuy){
 const pool=new Pool({connectionString:process.env.BRIDLE_TEST_DATABASE_URL});const environment=(await pool.query<{environment:'mock'|'sandbox'}>('SELECT environment FROM bridle.environment_binding')).rows[0]!.environment;
 const secret=randomBytes(32).toString('hex');let clock=Date.now();
 const registration=createRegistration(pool,{environment,pepper:randomBytes(32).toString('hex'),code:()=> '123456',email:createMockEmail()});
 async function person(){const pending=await registration.start({fullName:'Buy Fixture',email:'buy-'+randomUUID()+'@example.test',password:'a secure fixture phrase'},randomUUID());assert.ok(pending.ok);const value=await registration.verify(pending.value.challengeToken,'123456');assert.ok(value.ok);return value.value;}
 const owner=await person(),other=await person();
 const verification=createVerification(pool,{environment,adapter:environment==='mock'?createMockVerification(secret):unavailableVerification,testTradePolicy:true,now:()=>clock});
 async function approve(){if(environment!=='mock')return;const value=await verification.start(owner.userId);const body=JSON.stringify({eventId:randomUUID(),sessionId:value.session!.id,state:'verified',sequence:1}),timestamp=String(Math.floor(Date.now()/1000));await verification.callback(body,{'x-bridle-mock-timestamp':timestamp,'x-bridle-mock-signature':createHmac('sha256',secret).update(timestamp+'.'+body).digest('hex')});}
 const buy=createBuy(pool,{environment,adapter:environment==='mock'?adapter:unavailableBuy,verification,now:()=>clock});
 const banks=createBanks(pool,{environment,adapter:environment==='mock'?mockBankAdapter:unavailableBanks});
 const app=createApp(readConfig({BRIDLE_ENV:environment,BRIDLE_WEB_ORIGIN:'http://localhost:8081'}),{buy,banks,verification,sessions:createStoredSessions(pool,environment)});
 const auth={authorization:'Bearer '+owner.sessionToken},stranger={authorization:'Bearer '+other.sessionToken};
 const post=(url:string,payload:Record<string,unknown>,headers:Record<string,string>=auth)=>app.inject({method:'POST',url,payload,headers});
 const pair=mockBuy.pairs.find(p=>p.asset==='USDT'&&p.network==='TRC20'&&p.currency==='NGN')!;
 async function bank(){const l=await banks.lookup(owner.userId,{bankId:'fixture-ng-0',country:'NG',currency:'NGN',accountNumber:'0000000001'});return banks.save(owner.userId,l.id);}
 async function readyDraft(){await approve();const b=await bank(),d=await buy.create(owner.userId);return buy.update(owner.userId,d.id,d.revision,{pairId:pair.id,amount:'100000',address:pair.fixtureAddress,tag:'',bankAccountId:b.id});}
 const confirmBody=(d:BuyDraft)=>({revision:d.revision,quoteId:d.quote!.snapshot.id,quoteVersion:d.quote!.snapshot.version,idempotencyKey:d.confirmationKey,consent:true});
 return {pool,environment,owner,other,verification,approve,buy,banks,app,auth,stranger,post,pair,bank,readyDraft,confirmBody,advance:(ms:number)=>{clock+=ms;},close:async()=>{await app.close();await pool.end();}};
}
test('Buy fixtures cannot activate real or partial sandbox financial access',()=>{
 assert.equal(readConfig({}).buy.mode,'unavailable');for(const env of [{BRIDLE_BUY_MODE:'mock'},{BRIDLE_ENV:'sandbox',BRIDLE_BUY_MODE:'mock'},{BRIDLE_BUY_MODE:'greenstreet'}])assert.throws(()=>readConfig(env));
});
test('Buy sessions, origin and strict schemas reject unauthenticated or tampered financial input',database,async()=>{
 const h=await harness();try{
  for(const url of ['/v1/buy/catalog','/v1/buy/draft'])assert.equal((await h.app.inject(url)).statusCode,401);
  assert.equal((await h.app.inject({url:'/v1/buy/draft?userId=other',headers:h.auth})).statusCode,400);
  assert.equal((await h.post('/v1/buy/drafts',{userId:h.other.userId})).statusCode,400);
  assert.equal((await h.post('/v1/buy/drafts',{}, {...h.auth,origin:'https://evil.test'})).statusCode,403);
  assert.equal((await h.post('/v1/buy/drafts/'+randomUUID()+'/confirm',{revision:0,quoteId:randomUUID(),quoteVersion:1,idempotencyKey:randomUUID(),consent:true,amount:'1',expiresAt:'2099-01-01'})).statusCode,400);
  const res=await h.post('/v1/buy/drafts',{});assert.equal(res.statusCode,h.environment==='mock'?403:503);
  assert.equal((await h.buy.catalog()).available,h.environment==='mock');
 }finally{await h.close();}
});
test('verified fixture users have one durable open draft, with owner and optimistic revision checks',database,async()=>{
 const h=await harness();try{if(h.environment!=='mock')return;await h.approve();const drafts=await Promise.all(Array.from({length:5},()=>h.buy.create(h.owner.userId)));assert.ok(drafts.every(d=>d.id===drafts[0]!.id));
  const d=drafts[0]!;assert.equal((await h.app.inject({url:'/v1/buy/drafts/'+d.id,headers:h.stranger})).statusCode,404);
  const changed=await h.buy.update(h.owner.userId,d.id,d.revision,{pairId:h.pair.id,amount:'50000.01',address:'',tag:'',bankAccountId:null});assert.equal((await h.buy.get(h.owner.userId)).amount,'50000.01');assert.equal(changed.revision,1);
  await assert.rejects(h.buy.update(h.owner.userId,d.id,0,{pairId:h.pair.id,amount:'2',address:'',tag:'',bankAccountId:null}),{code:'BUY_CONFLICT'});
 }finally{await h.close();}
});
test('estimates use exact minor units, explicit pair coverage and currency-specific limits',database,async()=>{
 const h=await harness();try{if(h.environment!=='mock')return;await h.approve();for(const p of mockBuy.pairs){const e=await h.buy.estimate(h.owner.userId,p.id,p.minAmount);assert.equal(e.kind,'buy_estimate');assert.equal(BigInt(e.gross.minorUnits)-BigInt(e.fee.minorUnits)-BigInt(e.spread.minorUnits),BigInt(e.net.minorUnits));assert.equal(e.net.unit.scale,p.assetScale);}
  for(const amount of ['0','-1','1e5','1000.001','1000001'])await assert.rejects(h.buy.estimate(h.owner.userId,h.pair.id,amount),{code:'BUY_INVALID_AMOUNT'});
  await assert.rejects(h.buy.estimate(h.owner.userId,'USDT:anywhere','10000'),{code:'BUY_UNSUPPORTED'});
  assert.notEqual((await h.buy.estimate(h.owner.userId,h.pair.id,'1000.01')).gross.minorUnits,(await h.buy.estimate(h.owner.userId,h.pair.id,'1000')).gross.minorUnits);
 }finally{await h.close();}
});
test('wrong-network wallets, missing tags and incompatible banks cannot reach a final quote',database,async()=>{
 const h=await harness();try{if(h.environment!=='mock')return;await h.approve();const d=await h.buy.create(h.owner.userId);
  await assert.rejects(h.buy.update(h.owner.userId,d.id,0,{pairId:h.pair.id,amount:'100000',address:'0x-unverified-real-looking-address',tag:'',bankAccountId:null}),{code:'BUY_INVALID_DESTINATION'});
  const xrp=mockBuy.pairs.find(p=>p.asset==='XRP'&&p.currency==='NGN')!;
  await assert.rejects(h.buy.update(h.owner.userId,d.id,0,{pairId:xrp.id,amount:'100000',address:xrp.fixtureAddress,tag:'',bankAccountId:null}),{code:'BUY_INVALID_DESTINATION'});
  const partial=await h.buy.update(h.owner.userId,d.id,0,{pairId:h.pair.id,amount:'100000',address:h.pair.fixtureAddress,tag:'',bankAccountId:null});await assert.rejects(h.buy.issue(h.owner.userId,d.id,partial.revision),{code:'BUY_INVALID_BANK'});
  const l=await h.banks.lookup(h.owner.userId,{bankId:'fixture-us-wise',country:'US',currency:'USD',accountNumber:'0000000001'}),usd=await h.banks.save(h.owner.userId,l.id);
  await assert.rejects(h.buy.update(h.owner.userId,d.id,partial.revision,{pairId:h.pair.id,amount:'100000',address:h.pair.fixtureAddress,tag:'',bankAccountId:usd.id}),{code:'BUY_INVALID_BANK'});
 }finally{await h.close();}
});
test('amount/destination/account edits and replacement quotes invalidate earlier confirmation consent',database,async()=>{
 const h=await harness();try{if(h.environment!=='mock')return;const d=await h.readyDraft(),q=await h.buy.issue(h.owner.userId,d.id,d.revision),old=h.confirmBody(q);
  const newer=await h.buy.issue(h.owner.userId,d.id,d.revision);assert.notEqual(newer.quote!.snapshot.id,q.quote!.snapshot.id);
  assert.equal((await h.post('/v1/buy/drafts/'+d.id+'/confirm',old)).json().error.code,'BUY_QUOTE_CHANGED');
  const edited=await h.buy.update(h.owner.userId,d.id,d.revision,{pairId:h.pair.id,amount:'50000',address:h.pair.fixtureAddress,tag:'',bankAccountId:d.bankAccountId});assert.equal(edited.quote,null);
  assert.equal((await h.post('/v1/buy/drafts/'+d.id+'/confirm',h.confirmBody(newer))).json().error.code,'BUY_CONFLICT');
  const quote=await h.buy.issue(h.owner.userId,d.id,edited.revision);assert.notEqual(quote.quote!.snapshot.principal.minorUnits,q.quote!.snapshot.principal.minorUnits);
  await assert.rejects(h.pool.query('UPDATE bridle.quote_snapshots SET expires_at=now() WHERE environment=$1 AND id=$2',[h.environment,q.quote!.snapshot.id]),{code:'23514'});
 }finally{await h.close();}
});
test('parallel confirmation and durable retries create one awaiting-fiat order with no settlement',database,async()=>{
 const h=await harness();try{if(h.environment!=='mock')return;const d=await h.readyDraft(),q=await h.buy.issue(h.owner.userId,d.id,d.revision),payload=h.confirmBody(q);
  const other=await h.post('/v1/buy/drafts/'+d.id+'/confirm',payload,h.stranger);assert.ok([403,404].includes(other.statusCode));
  const results=await Promise.all(Array.from({length:8},()=>h.post('/v1/buy/drafts/'+d.id+'/confirm',payload)));assert.ok(results.every(r=>r.statusCode===200));const id=results[0]!.json<BuyDraft>().order!.id;assert.ok(results.every(r=>r.json<BuyDraft>().order!.id===id));
  assert.equal((await h.buy.get(h.owner.userId)).order!.status,'awaiting_fiat');assert.equal((await h.pool.query('SELECT * FROM bridle.orders WHERE environment=$1 AND quote_id=$2',[h.environment,q.quote!.snapshot.id])).rowCount,1);
  assert.equal((await h.pool.query('SELECT * FROM bridle.order_audit WHERE environment=$1 AND order_id=$2',[h.environment,id])).rowCount,2);assert.equal((await h.pool.query('SELECT * FROM bridle.journal_entries WHERE environment=$1 AND order_id=$2',[h.environment,id])).rowCount,0);
  h.advance(180000);assert.equal((await h.post('/v1/buy/drafts/'+d.id+'/confirm',payload)).json<BuyDraft>().order!.id,id);
  await assert.rejects(h.buy.update(h.owner.userId,d.id,d.revision,{pairId:h.pair.id,amount:'50000',address:h.pair.fixtureAddress,tag:'',bankAccountId:d.bankAccountId}),{code:'BUY_CONFLICT'});
  const next=await h.buy.create(h.owner.userId),n=await h.buy.update(h.owner.userId,next.id,next.revision,{pairId:h.pair.id,amount:'50000',address:h.pair.fixtureAddress,tag:'',bankAccountId:d.bankAccountId}),nq=await h.buy.issue(h.owner.userId,n.id,n.revision);
  assert.equal((await h.post('/v1/buy/drafts/'+n.id+'/confirm',{...h.confirmBody(nq),idempotencyKey:q.confirmationKey})).json().error.code,'BUY_CONFLICT');
 }finally{await h.close();}
});
test('expired quotes and newly revoked eligibility are rechecked at the write boundary',database,async()=>{
 const h=await harness();try{if(h.environment!=='mock')return;const d=await h.readyDraft(),q=await h.buy.issue(h.owner.userId,d.id,d.revision);h.advance(120000);
  assert.equal((await h.post('/v1/buy/drafts/'+d.id+'/confirm',h.confirmBody(q))).json().error.code,'BUY_QUOTE_EXPIRED');
  const fresh=await h.buy.issue(h.owner.userId,d.id,d.revision);await h.pool.query("UPDATE bridle.auth_users SET kyc_status='rejected' WHERE environment=$1 AND id=$2",[h.environment,h.owner.userId]);
  assert.equal((await h.post('/v1/buy/drafts/'+d.id+'/confirm',h.confirmBody(fresh))).statusCode,403);assert.equal((await h.pool.query('SELECT * FROM bridle.orders WHERE environment=$1 AND quote_id=$2',[h.environment,fresh.quote!.snapshot.id])).rowCount,0);
 }finally{await h.close();}
});
test('inconsistent adapter totals cannot be persisted as a trusted executable fixture quote',database,async()=>{
 const h=await harness({...mockBuy,async estimate(p,m){const e=await mockBuy.estimate(p,m);return {...e,net:{...e.net,minorUnits:'999999999999999999999'}};}});try{if(h.environment!=='mock')return;const d=await h.readyDraft();await assert.rejects(h.buy.issue(h.owner.userId,d.id,d.revision),{code:'BUY_UNAVAILABLE'});assert.equal((await h.buy.get(h.owner.userId)).quote,null);
 }finally{await h.close();}
});
test('a reconciled quote with a misleading displayed price is rejected before storage',database,async()=>{
 const h=await harness({...mockBuy,async estimate(p,m){return {...await mockBuy.estimate(p,m),price:'1'};}});try{if(h.environment!=='mock')return;const d=await h.readyDraft();await assert.rejects(h.buy.issue(h.owner.userId,d.id,d.revision),{code:'BUY_UNAVAILABLE'});assert.equal((await h.buy.get(h.owner.userId)).quote,null);
 }finally{await h.close();}
});
