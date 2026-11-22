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
import {createSell} from '../src/sell/service.js';
import {mockSell,unavailableSell,type SellAdapter} from '../src/providers/sell.js';
import {createBanks} from '../src/banks/service.js';
import {mockBankAdapter,unavailableBanks} from '../src/providers/banks.js';
import type {SellDraft} from '@bridle/domain';
const database={skip:!process.env.BRIDLE_TEST_DATABASE_URL};
async function harness(adapter:SellAdapter=mockSell){
 const pool=new Pool({connectionString:process.env.BRIDLE_TEST_DATABASE_URL});const environment=(await pool.query<{environment:'mock'|'sandbox'}>('SELECT environment FROM bridle.environment_binding')).rows[0]!.environment;
 const secret=randomBytes(32).toString('hex');let clock=Date.now();
 const registration=createRegistration(pool,{environment,pepper:randomBytes(32).toString('hex'),code:()=> '123456',email:createMockEmail()});
 async function person(){const pending=await registration.start({fullName:'Sell Fixture',email:'sell-'+randomUUID()+'@example.test',password:'a secure fixture phrase'},randomUUID());assert.ok(pending.ok);const value=await registration.verify(pending.value.challengeToken,'123456');assert.ok(value.ok);return value.value;}
 const owner=await person(),other=await person();
 const verification=createVerification(pool,{environment,adapter:environment==='mock'?createMockVerification(secret):unavailableVerification,testTradePolicy:true,now:()=>clock});
 let approved=false;
 async function approve(){if(environment!=='mock'||approved)return;approved=true;const value=await verification.start(owner.userId);const body=JSON.stringify({eventId:randomUUID(),sessionId:value.session!.id,state:'verified',sequence:1}),timestamp=String(Math.floor(Date.now()/1000));await verification.callback(body,{'x-bridle-mock-timestamp':timestamp,'x-bridle-mock-signature':createHmac('sha256',secret).update(timestamp+'.'+body).digest('hex')});}
 const sell=createSell(pool,{environment,adapter:environment==='mock'?adapter:unavailableSell,verification,now:()=>clock});
 const banks=createBanks(pool,{environment,adapter:environment==='mock'?mockBankAdapter:unavailableBanks});
 const app=createApp(readConfig({BRIDLE_ENV:environment,BRIDLE_WEB_ORIGIN:'http://localhost:8081'}),{sell,banks,verification,sessions:createStoredSessions(pool,environment)});
 const auth={authorization:'Bearer '+owner.sessionToken},stranger={authorization:'Bearer '+other.sessionToken};
 const post=(url:string,payload:Record<string,unknown>,headers:Record<string,string>=auth)=>app.inject({method:'POST',url,payload,headers});
 const pair=mockSell.pairs.find(p=>p.asset==='USDT'&&p.network==='TRC20'&&p.currency==='NGN')!;
 let saved:Awaited<ReturnType<typeof banks.save>>|undefined;
 async function bank(){if(saved)return saved;const l=await banks.lookup(owner.userId,{bankId:'fixture-ng-0',country:'NG',currency:'NGN',accountNumber:'0000000001'});return saved=await banks.save(owner.userId,l.id);}
 async function readyDraft(){await approve();const b=await bank(),d=await sell.create(owner.userId);return sell.update(owner.userId,d.id,d.revision,{pairId:pair.id,amount:'100',bankAccountId:b.id});}
 const confirmBody=(d:SellDraft)=>({revision:d.revision,quoteId:d.quote!.snapshot.id,quoteVersion:d.quote!.snapshot.version,idempotencyKey:d.confirmationKey,consent:true});
 return {pool,environment,owner,other,verification,approve,sell,banks,app,auth,stranger,post,pair,bank,readyDraft,confirmBody,advance:(ms:number)=>{clock+=ms;},close:async()=>{await app.close();await pool.end();}};
}

test('Sell configuration and construction cannot enable real or partial financial services',()=>{
 assert.equal(readConfig({}).sell.mode,'unavailable');for(const e of [{BRIDLE_SELL_MODE:'mock'},{BRIDLE_ENV:'sandbox',BRIDLE_SELL_MODE:'mock'},{BRIDLE_SELL_MODE:'greenstreet'}])assert.throws(()=>readConfig(e));
});
test('Sell authentication, origin, ownership and closed input schemas fail closed',database,async()=>{const h=await harness();try{
 for(const url of ['/v1/sell/catalog','/v1/sell/draft'])assert.equal((await h.app.inject(url)).statusCode,401);
 assert.equal((await h.post('/v1/sell/drafts',{userId:h.other.userId})).statusCode,400);assert.equal((await h.post('/v1/sell/drafts',{}, {...h.auth,origin:'https://evil.test'})).statusCode,403);
 assert.equal((await h.post('/v1/sell/drafts/'+randomUUID()+'/confirm',{revision:0,quoteId:randomUUID(),quoteVersion:1,idempotencyKey:randomUUID(),consent:true,net:'999',address:'attacker'})).statusCode,400);
 assert.equal((await h.post('/v1/sell/drafts',{})).statusCode,h.environment==='mock'?403:503);if(h.environment!=='mock')return;
 const d=await h.readyDraft();assert.equal((await h.app.inject({url:'/v1/sell/drafts/'+d.id,headers:h.stranger})).statusCode,404);assert.equal((await h.app.inject({url:'/v1/sell/draft?userId=other',headers:h.auth})).statusCode,400);
}finally{await h.close();}});
test('one durable open Sell draft and expected revisions survive concurrent creation and reads',database,async()=>{const h=await harness();try{if(h.environment!=='mock')return;await h.approve();const values=await Promise.all(Array.from({length:8},()=>h.sell.create(h.owner.userId)));assert.ok(values.every(d=>d.id===values[0]!.id));const d=values[0]!;const changed=await h.sell.update(h.owner.userId,d.id,0,{pairId:h.pair.id,amount:'100.000001',bankAccountId:null});assert.equal((await h.sell.get(h.owner.userId)).amount,'100.000001');await assert.rejects(h.sell.update(h.owner.userId,d.id,0,{pairId:h.pair.id,amount:'100',bankAccountId:null}),{code:'SELL_CONFLICT'});assert.equal(changed.revision,1);
}finally{await h.close();}});
test('all explicit Sell fixture pairs preserve crypto precision and reconcile fiat gross/fee/spread/net',database,async()=>{const h=await harness();try{if(h.environment!=='mock')return;await h.approve();assert.equal(mockSell.pairs.length,22);for(const p of mockSell.pairs){const e=await h.sell.estimate(h.owner.userId,p.id,p.minAmount);assert.equal(e.principal.unit.id,'fixture:'+p.asset+':'+p.network);assert.equal(e.principal.unit.scale,p.assetScale);assert.equal(e.net.unit.id,'fixture:'+p.currency);assert.equal(BigInt(e.gross.minorUnits)-BigInt(e.fee.minorUnits)-BigInt(e.spread.minorUnits),BigInt(e.net.minorUnits));}
 for(const amount of ['0','-1','1e3','9.999999','10.0000001','100000.000001'])await assert.rejects(h.sell.estimate(h.owner.userId,h.pair.id,amount),{code:'SELL_INVALID_AMOUNT'});await assert.rejects(h.sell.estimate(h.owner.userId,'USDT:any-network','100'),{code:'SELL_UNSUPPORTED'});
}finally{await h.close();}});
test('missing, currency-incompatible and cross-user beneficiaries cannot reach Sell review',database,async()=>{const h=await harness();try{if(h.environment!=='mock')return;await h.approve();const d=await h.sell.create(h.owner.userId),partial=await h.sell.update(h.owner.userId,d.id,0,{pairId:h.pair.id,amount:'100',bankAccountId:null});await assert.rejects(h.sell.issue(h.owner.userId,d.id,partial.revision),{code:'SELL_INVALID_BANK'});
 const usdLookup=await h.banks.lookup(h.owner.userId,{bankId:'fixture-us-wise',country:'US',currency:'USD',accountNumber:'0000000001'}),usd=await h.banks.save(h.owner.userId,usdLookup.id);await assert.rejects(h.sell.update(h.owner.userId,d.id,partial.revision,{pairId:h.pair.id,amount:'100',bankAccountId:usd.id}),{code:'SELL_INVALID_BANK'});
 const otherLookup=await h.banks.lookup(h.other.userId,{bankId:'fixture-ng-0',country:'NG',currency:'NGN',accountNumber:'0000000001'}),other=await h.banks.save(h.other.userId,otherLookup.id);await assert.rejects(h.sell.update(h.owner.userId,d.id,partial.revision,{pairId:h.pair.id,amount:'100',bankAccountId:other.id}),{code:'SELL_INVALID_BANK'});
 await assert.rejects(h.pool.query("UPDATE bridle.bank_accounts SET status='unverified' WHERE environment=$1 AND id=$2",[h.environment,usd.id]),{code:'23514'});
}finally{await h.close();}});
test('quote replacement, amount/network/bank edits and stale consent cannot confirm previous Sell terms',database,async()=>{const h=await harness();try{if(h.environment!=='mock')return;const d=await h.readyDraft(),q=await h.sell.issue(h.owner.userId,d.id,d.revision),old=h.confirmBody(q),newer=await h.sell.issue(h.owner.userId,d.id,d.revision);assert.notEqual(newer.quote!.snapshot.id,q.quote!.snapshot.id);assert.equal((await h.post('/v1/sell/drafts/'+d.id+'/confirm',old)).json().error.code,'SELL_QUOTE_CHANGED');
 const edited=await h.sell.update(h.owner.userId,d.id,d.revision,{pairId:h.pair.id,amount:'50',bankAccountId:d.bankAccountId});assert.equal(edited.quote,null);assert.equal((await h.post('/v1/sell/drafts/'+d.id+'/confirm',h.confirmBody(newer))).json().error.code,'SELL_CONFLICT');const fresh=await h.sell.issue(h.owner.userId,d.id,edited.revision);assert.equal(fresh.quote!.snapshot.principal.minorUnits,'50000000');
 const network=mockSell.pairs.find(p=>p.asset==='USDT'&&p.currency==='NGN'&&p.network==='ERC20')!;const changed=await h.sell.update(h.owner.userId,d.id,edited.revision,{pairId:network.id,amount:'50',bankAccountId:d.bankAccountId});assert.equal(changed.quote,null);
}finally{await h.close();}});
test('parallel Sell confirmation and lost-response retries produce one order and one immutable prepared intent',database,async()=>{const h=await harness();try{if(h.environment!=='mock')return;const d=await h.readyDraft(),q=await h.sell.issue(h.owner.userId,d.id,d.revision),payload=h.confirmBody(q);const result=await Promise.all(Array.from({length:8},()=>h.post('/v1/sell/drafts/'+d.id+'/confirm',payload)));assert.ok(result.every(r=>r.statusCode===200));const accepted=result[0]!.json<SellDraft>(),id=accepted.order!.id;assert.ok(result.every(r=>r.json<SellDraft>().order!.id===id));assert.equal(accepted.order!.status,'awaiting_crypto');assert.equal(accepted.intent!.status,'prepared');assert.equal(accepted.intent!.payout.id,d.bankAccountId);assert.equal(accepted.intent!.expected.minorUnits,q.quote!.snapshot.principal.minorUnits);assert.ok(!('address' in accepted.intent!));
 assert.equal((await h.pool.query('SELECT * FROM bridle.sell_deposit_intents WHERE environment=$1 AND order_id=$2',[h.environment,id])).rowCount,1);assert.equal((await h.pool.query('SELECT * FROM bridle.journal_entries WHERE order_id=$1',[id])).rowCount,0);assert.equal((await h.pool.query('SELECT * FROM bridle.delivery_jobs WHERE order_id=$1',[id])).rowCount,0);
 h.advance(180000);assert.equal((await h.post('/v1/sell/drafts/'+d.id+'/confirm',payload)).json<SellDraft>().intent!.id,accepted.intent!.id);await assert.rejects(h.sell.update(h.owner.userId,d.id,d.revision,{pairId:h.pair.id,amount:'50',bankAccountId:d.bankAccountId}),{code:'SELL_CONFLICT'});
 await assert.rejects(h.pool.query("UPDATE bridle.sell_deposit_intents SET network='WRONG' WHERE order_id=$1",[id]),{code:'23514'});await assert.rejects(h.pool.query("UPDATE bridle.sell_drafts SET amount='1' WHERE environment=$1 AND id=$2",[h.environment,d.id]),{code:'23514'});
 const next=await h.sell.create(h.owner.userId);assert.equal((await h.sell.get(h.owner.userId)).id,next.id);const n=await h.sell.update(h.owner.userId,next.id,0,{pairId:h.pair.id,amount:'50',bankAccountId:d.bankAccountId}),nq=await h.sell.issue(h.owner.userId,n.id,n.revision);assert.equal((await h.post('/v1/sell/drafts/'+n.id+'/confirm',{...h.confirmBody(nq),idempotencyKey:q.confirmationKey})).json().error.code,'SELL_CONFLICT');
}finally{await h.close();}});
test('server expiry and newly rejected eligibility block Sell acceptance without partial orders/intents',database,async()=>{const h=await harness();try{if(h.environment!=='mock')return;const d=await h.readyDraft(),q=await h.sell.issue(h.owner.userId,d.id,d.revision);h.advance(120000);assert.equal((await h.post('/v1/sell/drafts/'+d.id+'/confirm',h.confirmBody(q))).json().error.code,'SELL_QUOTE_EXPIRED');const fresh=await h.sell.issue(h.owner.userId,d.id,d.revision);await h.pool.query("UPDATE bridle.auth_users SET kyc_status='rejected' WHERE environment=$1 AND id=$2",[h.environment,h.owner.userId]);assert.equal((await h.post('/v1/sell/drafts/'+d.id+'/confirm',h.confirmBody(fresh))).statusCode,403);assert.equal((await h.pool.query('SELECT * FROM bridle.sell_deposit_intents WHERE user_id=$1',[h.owner.userId])).rowCount,0);
}finally{await h.close();}});
test('beneficiary material changes require a fresh Sell quote and accepted snapshots stay frozen',database,async()=>{const h=await harness();try{if(h.environment!=='mock')return;const d=await h.readyDraft(),q=await h.sell.issue(h.owner.userId,d.id,d.revision);await h.pool.query("UPDATE bridle.bank_accounts SET provider_reference='fixture:changed',account_name='Changed Fixture' WHERE environment=$1 AND id=$2",[h.environment,d.bankAccountId]);assert.equal((await h.post('/v1/sell/drafts/'+d.id+'/confirm',h.confirmBody(q))).json().error.code,'SELL_QUOTE_CHANGED');const updated=await h.sell.issue(h.owner.userId,d.id,d.revision);assert.equal(updated.quote!.bank.accountName,'Changed Fixture');const accepted=await h.sell.confirm(h.owner.userId,d.id,h.confirmBody(updated));await h.pool.query("UPDATE bridle.bank_accounts SET account_name='Later Fixture' WHERE environment=$1 AND id=$2",[h.environment,d.bankAccountId]);assert.equal((await h.sell.get(h.owner.userId,d.id)).intent!.payout.accountName,'Changed Fixture');assert.equal(accepted.intent!.payout.maskedNumber,'•••• 0001');const raw=(await h.pool.query('SELECT beneficiary_snapshot FROM bridle.sell_deposit_intents WHERE order_id=$1',[accepted.order!.id])).rows[0];assert.equal(raw.beneficiary_snapshot.providerReference,'fixture:changed');
}finally{await h.close();}});
test('invalid Sell adapter totals, displayed price and failed intent preparation cannot leave a trade',database,async()=>{
 for(const fault of ['totals','price','intent','network']){const adapter:SellAdapter={...mockSell,async estimate(p,m){const e=await mockSell.estimate(p,m);return fault==='totals'?{...e,net:{...e.net,minorUnits:'1'}}:fault==='price'?{...e,price:'1'}:e;},async prepareIntent(id,p,m){if(fault==='intent')throw Error('Fixture unavailable');const v=await mockSell.prepareIntent(id,p,m);return fault==='network'?{...v,network:'WRONG'}:v;}};
  const h=await harness(adapter);try{if(h.environment!=='mock')continue;const d=await h.readyDraft();if(['totals','price'].includes(fault))await assert.rejects(h.sell.issue(h.owner.userId,d.id,d.revision),{code:'SELL_UNAVAILABLE'});else{const q=await h.sell.issue(h.owner.userId,d.id,d.revision);await assert.rejects(h.sell.confirm(h.owner.userId,d.id,h.confirmBody(q)),{code:'SELL_UNAVAILABLE'});}assert.equal((await h.pool.query('SELECT * FROM bridle.orders WHERE environment=$1 AND user_id=$2',[h.environment,h.owner.userId])).rowCount,0);assert.equal((await h.pool.query('SELECT * FROM bridle.sell_deposit_intents WHERE user_id=$1',[h.owner.userId])).rowCount,0);
  }finally{await h.close();}
 }
});
