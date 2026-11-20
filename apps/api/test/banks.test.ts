import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes} from 'node:crypto';
import {Pool} from 'pg';
import {createApp} from '../src/app.js';
import {readConfig} from '../src/config.js';
import {createBanks} from '../src/banks/service.js';
import {mockBankAdapter,unavailableBanks} from '../src/providers/banks.js';
import {createRegistration} from '../src/auth/registration.js';
import {createMockEmail} from '../src/providers/email.js';
import {createStoredSessions} from '../src/auth/stored-session.js';

const database={skip:!process.env.BRIDLE_TEST_DATABASE_URL};
async function harness(){
  const pool=new Pool({connectionString:process.env.BRIDLE_TEST_DATABASE_URL});
  const environment=(await pool.query<{environment:'mock'|'sandbox'}>('SELECT environment FROM bridle.environment_binding')).rows[0]!.environment;
  const registration=createRegistration(pool,{environment,pepper:randomBytes(32).toString('hex'),code:()=> '123456',email:createMockEmail()});
  async function person(){const pending=await registration.start({fullName:'Bank Fixture Owner',email:'bank-'+randomUUID()+'@example.test',password:'a secure fixture passphrase'},randomUUID());assert.ok(pending.ok);const verified=await registration.verify(pending.value.challengeToken,'123456');assert.ok(verified.ok);return verified.value;}
  const owner=await person(),other=await person();let clock=Date.now();
  const banks=createBanks(pool,{environment,adapter:environment==='mock'?mockBankAdapter:unavailableBanks,now:()=>clock});
  const app=createApp(readConfig({BRIDLE_ENV:environment,BRIDLE_WEB_ORIGIN:'http://localhost:8081'}),{banks,sessions:createStoredSessions(pool,environment)});
  const auth={authorization:'Bearer '+owner.sessionToken},stranger={authorization:'Bearer '+other.sessionToken};
  const post=(url:string,payload:Record<string,unknown>,headers:Record<string,string>=auth)=>app.inject({method:'POST',url,payload,headers});
  const input={bankId:'fixture-ng-0',country:'NG',currency:'NGN',accountNumber:'0000000001'};
  return {pool,environment,banks,owner,other,app,auth,stranger,post,input,advance:(ms:number)=>{clock+=ms;},close:async()=>{await app.close();await pool.end();}};
}

test('bank fixtures cannot be enabled for sandbox or mistaken for a real service',()=>{
  assert.equal(readConfig({}).banks.mode,'unavailable');
  for(const env of [{BRIDLE_ENV:'sandbox',BRIDLE_BANK_MODE:'mock'},{BRIDLE_BANK_MODE:'mock'},{BRIDLE_BANK_MODE:'greenstreet'}])assert.throws(()=>readConfig(env));
});

test('bank endpoints require sessions, reject owner/name injection and enforce origin',database,async()=>{
  const h=await harness();try{
    for(const url of ['/v1/banks','/v1/bank-accounts'])assert.equal((await h.app.inject(url)).statusCode,401);
    assert.equal((await h.app.inject({url:'/v1/bank-accounts?userId='+h.other.userId,headers:h.auth})).statusCode,400);
    assert.equal((await h.app.inject({url:'/v1/banks?country=NG',headers:h.auth})).statusCode,400);
    assert.equal((await h.post('/v1/bank-accounts/lookups',{...h.input,accountName:'Injected name'})).statusCode,400);
    assert.equal((await h.post('/v1/bank-accounts',{lookupId:randomUUID(),confirmed:true,accountName:'Injected'})).statusCode,400);
    assert.equal((await h.post('/v1/bank-accounts',{lookupId:randomUUID(),confirmed:false})).statusCode,400);
    assert.equal((await h.post('/v1/bank-accounts/lookups',h.input,{...h.auth,origin:'https://evil.test'})).statusCode,403);
    const list=await h.app.inject({url:'/v1/bank-accounts',headers:h.auth});assert.equal(list.statusCode,200);assert.equal(list.headers['cache-control'],'no-store');assert.deepEqual(list.json().accounts,[]);
  }finally{await h.close();}
});

test('catalog scope and lookup failures cannot produce a verification reference',database,async()=>{
  const h=await harness();try{
    if(h.environment==='sandbox'){
      assert.equal((await h.app.inject({url:'/v1/banks',headers:h.auth})).json().mode,'unavailable');
      assert.equal((await h.post('/v1/bank-accounts/lookups',h.input)).json().error.code,'BANKS_UNAVAILABLE');
      assert.equal((await h.post('/v1/bank-accounts',{lookupId:randomUUID(),confirmed:true})).statusCode,503);return;
    }
    const catalog=(await h.app.inject({url:'/v1/banks?country=NG&currency=NGN',headers:h.auth})).json();assert.equal(catalog.banks.length,5);assert.ok(catalog.banks.every((b:{currency:string})=>b.currency==='NGN'));
    const cases=[{input:{...h.input,country:'GH'},code:'UNSUPPORTED_BANK'},{input:{...h.input,accountNumber:'9999999999'},code:'INVALID_ACCOUNT'},
      {input:{...h.input,accountNumber:'0000000002'},code:'LOOKUP_UNAVAILABLE'},{input:{...h.input,accountNumber:'0000000003'},code:'NAME_REVIEW_REQUIRED'}];
    for(const c of cases){const result=await h.post('/v1/bank-accounts/lookups',c.input);assert.equal(result.json().error.code,c.code);assert.equal(result.json().id,undefined);assert.ok(!result.body.includes(c.input.accountNumber));}
    assert.equal((await h.banks.list(h.owner.userId)).accounts.length,0);
  }finally{await h.close();}
});

test('confirmation is owner-bound, idempotent, masked and currency-bound under concurrent saves',database,async()=>{
  const h=await harness();try{
    if(h.environment==='sandbox'){await assert.rejects(h.banks.selectable(h.owner.userId,randomUUID(),{country:'NG',currency:'NGN'}));return;}
    const lookup=await h.post('/v1/bank-accounts/lookups',h.input);assert.equal(lookup.statusCode,200);assert.equal(lookup.json().accountName,'Demo Account');assert.ok(!lookup.body.includes(h.input.accountNumber));assert.equal(lookup.json().providerReference,undefined);
    const payload={lookupId:lookup.json().id,confirmed:true};
    assert.equal((await h.post('/v1/bank-accounts',payload,h.stranger)).statusCode,404);
    const saves=await Promise.all(Array.from({length:4},()=>h.post('/v1/bank-accounts',payload)));
    assert.ok(saves.every(r=>r.statusCode===200));const account=saves[0]!.json();assert.ok(saves.every(r=>r.json().id===account.id));assert.equal(account.maskedNumber,'•••• 0001');assert.equal(account.isDefault,true);assert.equal(account.providerReference,undefined);
    assert.equal((await h.banks.list(h.owner.userId)).accounts.length,1);assert.equal((await h.banks.list(h.other.userId)).accounts.length,0);
    assert.equal((await h.app.inject({url:'/v1/bank-accounts/'+account.id+'?country=NG&currency=NGN',headers:h.stranger})).statusCode,404);
    assert.equal((await h.app.inject({url:'/v1/bank-accounts/'+account.id+'?country=US&currency=USD',headers:h.auth})).statusCode,404);
    assert.equal((await h.app.inject({url:'/v1/bank-accounts/'+account.id+'?country=NG&currency=NGN',headers:h.auth})).statusCode,200);
    const again=await h.post('/v1/bank-accounts/lookups',h.input);assert.equal((await h.post('/v1/bank-accounts',{lookupId:again.json().id,confirmed:true})).json().id,account.id);
    const persisted=await h.pool.query('SELECT row_to_json(b) AS value FROM bridle.bank_accounts b WHERE environment=$1 AND user_id=$2',[h.environment,h.owner.userId]);assert.ok(!JSON.stringify(persisted.rows).includes(h.input.accountNumber));
  }finally{await h.close();}
});

test('expiry uses the server clock, failed attempts count and quota is durable and serialized',database,async()=>{
  const h=await harness();try{
    if(h.environment==='sandbox')return;
    const lookup=await h.post('/v1/bank-accounts/lookups',h.input);h.advance(300000);
    assert.equal((await h.post('/v1/bank-accounts',{lookupId:lookup.json().id,confirmed:true})).json().error.code,'LOOKUP_EXPIRED');
    const results=await Promise.all(Array.from({length:6},()=>h.post('/v1/bank-accounts/lookups',{...h.input,accountNumber:'9999999999'})));
    assert.equal(results.filter(r=>r.json().error.code==='INVALID_ACCOUNT').length,4);assert.equal(results.filter(r=>r.json().error.code==='LOOKUP_LIMIT').length,2);
    const freshService=createBanks(h.pool,{environment:h.environment,adapter:mockBankAdapter});await assert.rejects(freshService.lookup(h.owner.userId,h.input),{code:'LOOKUP_LIMIT'});
    h.advance(3600000);assert.equal((await h.post('/v1/bank-accounts/lookups',h.input)).statusCode,200);
  }finally{await h.close();}
});
