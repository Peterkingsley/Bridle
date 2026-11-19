import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkedRateCatalog,checkedIndicative,compatiblePair,calculateEstimate,rateState} from '../src/rates/model';
import type {RateCatalog,IndicativeRate} from '@bridle/domain';
const time=Date.parse('2026-11-20T12:00Z');
const catalog:RateCatalog={mode:'mock',state:'ready',assets:[{code:'BTC',name:'Bitcoin',scale:8,presets:['0.01']},{code:'ETH',name:'Ethereum',scale:8,presets:['0.15']}],currencies:[{code:'ZAR',name:'Rand',country:'South Africa',scale:2,symbol:'R'},{code:'NGN',name:'Naira',country:'Nigeria',scale:2,symbol:'₦'}],pairs:[{asset:'BTC',fiat:'ZAR',sides:['buy','sell']},{asset:'ETH',fiat:'ZAR',sides:['buy','sell']},{asset:'BTC',fiat:'NGN',sides:['sell']}]};
const rate:IndicativeRate={kind:'indicative',tradable:false,mode:'mock',state:'fresh',asset:'BTC',fiat:'ZAR',side:'sell',price:'123.456789',prices:{buy:'125',sell:'123.456789'},sources:[],updatedAt:new Date(time).toISOString(),staleAt:new Date(time+10000).toISOString(),expiresAt:new Date(time+20000).toISOString(),refreshAfter:new Date(time+5000).toISOString(),pricing:'sample_spread'};
test('switching assets and modes preserves compatible local currency and explains constrained markets',()=>{
  assert.equal(compatiblePair(catalog,'sell','ETH','ZAR')?.fiat,'ZAR');assert.equal(compatiblePair(catalog,'buy','ETH','ZAR')?.asset,'ETH');assert.equal(compatiblePair(catalog,'buy','BTC','NGN')?.fiat,'ZAR');
  assert.equal(compatiblePair({...catalog,pairs:[]},'sell','BTC','ZAR'),undefined);assert.equal(checkedRateCatalog(catalog),catalog);
  assert.throws(()=>checkedRateCatalog({...catalog,pairs:[{asset:'DOGE',fiat:'ZAR',sides:['sell']}]}));
});
test('estimates reject wrong identity, executable payloads, invalid values and changed precision',()=>{
  assert.equal(checkedIndicative(rate,'BTC','ZAR','sell'),rate);for(const change of [{asset:'ETH'},{fiat:'NGN'},{side:'buy'},{kind:'executable'},{tradable:true},{price:'NaN'},{price:0}])assert.throws(()=>checkedIndicative({...rate,...change},'BTC','ZAR','sell'));
  assert.equal(calculateEstimate(catalog,rate,'0.00000001',time).result,'0');assert.equal(calculateEstimate(catalog,rate,'500',time).result,'61728.39');
  for(const input of ['NaN','Infinity','-2','1e6','1.000000001'])assert.ok(calculateEstimate(catalog,rate,input,time).error);
  assert.equal(calculateEstimate(catalog,rate,'',time).result,'—');
});
test('clock aging marks stale then removes expired results without a fetch or client expiry override',()=>{
  assert.equal(rateState(rate,time),'fresh');assert.equal(rateState(rate,time+10000),'stale');assert.equal(rateState(rate,time+20000),'unavailable');assert.equal(calculateEstimate(catalog,rate,'10',time+20000).result,'—');
  assert.throws(()=>checkedIndicative({...rate,expiresAt:'invalid'},'BTC','ZAR','sell'));
});
