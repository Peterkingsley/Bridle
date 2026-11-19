import assert from 'node:assert/strict';
import {test} from 'node:test';
import {estimateAmount,multiplyDecimal} from '@bridle/domain';
import {createApp} from '../src/app.js';
import {readConfig} from '../src/config.js';
import {allPairs,configuredPairs,sampleUsd,sampleFiat} from '../src/rates/catalog.js';
import {createRates} from '../src/rates/service.js';
import {createReferenceReader} from '../src/providers/reference-rates.js';
const start=Date.parse('2026-11-20T12:00:00Z');
test('decimal estimates preserve large integers and tiny fractions and truncate receives',()=>{
  assert.equal(estimateAmount('9007199254740993','1.01','sell',0,2),'9097271247288402.93');
  assert.equal(estimateAmount('1','3','buy',2,8),'0.33333333');
  assert.equal(estimateAmount('0.00000001','60000.12345678','sell',8,2),'0');
  assert.equal(multiplyDecimal('0.123456789123456789','0.123456789123456789'),'0.015241578780673678515622620750190521');
  for(const bad of ['1e3','NaN','Infinity','-1',' 1','1,000','1.000000001'])assert.throws(()=>estimateAmount(bad,'1','sell',8,2));
  assert.throws(()=>estimateAmount('1','0','buy',2,8));
});
test('mock calculator covers every configured prototype pair and side without executable quotes',async()=>{
  const service=createRates({mode:'mock',pairs:allPairs,now:()=>start}),catalog=await service.catalog();
  assert.equal(catalog.pairs.length,30);assert.equal(catalog.assets.length,6);assert.equal(catalog.currencies.length,5);
  for(const p of allPairs)for(const side of p.sides){const rate=await service.rate(p.asset,p.fiat,side);assert.equal(rate.mode,'mock');assert.equal(rate.kind,'indicative');assert.equal(rate.tradable,false);assert.equal(rate.price,multiplyDecimal(sampleUsd[p.asset]!,sampleFiat[p.fiat]![side]));}
  assert.equal((await service.rate('DOGE','NGN','buy')).state,'unsupported');
  const limited=createRates({mode:'mock',pairs:configuredPairs('BTC:ZAR:sell')});assert.equal((await limited.catalog()).pairs.length,1);assert.equal((await limited.rate('BTC','ZAR','buy')).state,'unsupported');
});
test('reference cache single-flights concurrent reads, ages both sources, retains stale on failure and expires',async()=>{
  let now=start,calls=0,fail=false;
  const service=createRates({mode:'reference',pairs:configuredPairs('BTC:NGN:buy,BTC:NGN:sell'),now:()=>now,reader:{async read(){calls++;await new Promise(r=>setTimeout(r,5));if(fail)throw Error('private upstream credentials');return {crypto:{BTC:{price:'60000.12345678',asOf:start}},fx:{NGN:{price:'1500.1234',asOf:start-12*3600000}}};}}});
  const [catalog,rate]=await Promise.all([service.catalog(),service.rate('BTC','NGN','buy')]);assert.equal(calls,1);assert.equal(catalog.state,'ready');assert.equal(rate.state,'fresh');assert.equal(rate.price,multiplyDecimal('60000.12345678','1500.1234'));assert.equal(rate.prices.buy,rate.prices.sell);assert.equal(rate.sources.length,2);
  now+=300001;fail=true;assert.equal((await service.rate('BTC','NGN','buy')).state,'stale');assert.equal(calls,2);
  await service.rate('BTC','NGN','buy');assert.equal(calls,2);
  now=start+3600001;const expired=await service.rate('BTC','NGN','buy');assert.equal(expired.state,'unavailable');assert.equal(expired.price,null);
  const unavailable=createRates({mode:'reference',pairs:allPairs,reader:{async read(){throw Error('secret');}}});assert.equal((await unavailable.catalog()).state,'unavailable');assert.equal((await unavailable.rate('USDT','NGN','sell')).price,null);
});
test('old FX is stale independently of crypto and missing source rows do not enable markets',async()=>{
  const service=createRates({mode:'reference',pairs:allPairs,now:()=>start,reader:{async read(){return {crypto:{ETH:{price:'3000',asOf:start}},fx:{ZAR:{price:'18',asOf:start-40*3600000}}};}}});
  const catalog=await service.catalog();assert.deepEqual(catalog.assets.map(a=>a.code),['ETH']);assert.deepEqual(catalog.currencies.map(f=>f.code),['ZAR']);
  assert.equal((await service.rate('ETH','ZAR','sell')).state,'stale');assert.equal((await service.rate('USDT','ZAR','sell')).state,'unavailable');
});
test('public indicative routes reject client price, owner, expiry and quote parameters',async()=>{
  const app=createApp(readConfig({BRIDLE_RATES_MODE:'mock'}));try{
    const good=await app.inject('/v1/rates/indicative?asset=USDT&fiat=NGN&side=sell');assert.equal(good.statusCode,200);assert.equal(good.json().price,'1551');assert.equal(good.headers['cache-control'],'no-store');
    for(const extra of ['expiresAt=2099-01-01','price=1','userId=other','quoteId=demo'])assert.equal((await app.inject('/v1/rates/indicative?asset=BTC&fiat=NGN&side=buy&'+extra)).statusCode,400);
    assert.equal((await app.inject({method:'POST',url:'/v1/rates/indicative',payload:{price:'1',expiresAt:'2099'}})).statusCode,404);
    assert.equal((await app.inject('/v1/rates/catalog?owner=other')).statusCode,400);
    assert.equal((await app.inject('/v1/rates/indicative?asset=BTC&fiat=GHS&side=invalid')).statusCode,400);
    assert.equal((await app.inject('/v1/rates/indicative?asset=BTC&fiat=USD&side=buy')).json().state,'unsupported');
  }finally{await app.close();}
});
test('reference adapters use fixed origins and IDs, validate observations, and keep private headers on server',async()=>{
  const calls:Array<{url:string;headers:HeadersInit|undefined}>=[];
  const reader=createReferenceReader({assets:['USDT','BTC'],fiats:['NGN','GHS'],apiKey:'private-test-key',now:()=>start,fetcher:async(url,init)=>{
    calls.push({url:String(url),headers:init?.headers});return new Response(JSON.stringify(String(url).includes('coingecko')?{tether:{usd:0,last_updated_at:start/1000},bitcoin:{usd:60000.12345678,last_updated_at:start/1000}}:[{base:'USD',quote:'NGN',date:'2026-11-20',rate:1500},{base:'USD',quote:'GHS',date:'2099-01-01',rate:12}]));
  }});
  const result=await reader.read();assert.deepEqual(Object.keys(result.crypto),['BTC']);assert.deepEqual(Object.keys(result.fx),['NGN']);assert.equal(result.crypto.BTC?.price,'60000.12345678');
  assert.ok(calls[0]?.url.startsWith('https://api.coingecko.com/api/v3/simple/price?'));assert.ok(!calls.some(c=>c.url.includes('private-test-key')));assert.equal((calls[0]?.headers as Record<string,string>)['x-cg-demo-api-key'],'private-test-key');
  const keyless=createReferenceReader({assets:['BTC'],fiats:['NGN'],fetcher:async(_url,init)=>{assert.equal((init?.headers as Record<string,string>)['x-cg-demo-api-key'],undefined);throw Error('offline');}});await assert.rejects(()=>keyless.read());
});
test('configuration fails closed and market settings never enable financial production',async()=>{
  assert.equal(readConfig({}).rates.mode,'unavailable');assert.throws(()=>readConfig({BRIDLE_RATES_MODE:'live'}));assert.throws(()=>readConfig({BRIDLE_ENV:'production',BRIDLE_RATES_MODE:'reference'}));assert.throws(()=>configuredPairs('BTC:NGN:all'));
  const app=createApp(readConfig({BRIDLE_ENV:'sandbox',BRIDLE_RATES_MODE:'reference'}));try{assert.equal((await app.inject('/v1/rates/catalog')).json().state,'unavailable');}finally{await app.close();}
});
