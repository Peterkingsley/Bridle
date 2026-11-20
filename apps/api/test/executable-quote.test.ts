import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseMoney,type Quote} from '@bridle/domain';
import {quoteReference,storedQuotePreflight} from '../src/rates/executable.js';
const fiat={id:'fiat:NGN',scale:2},token={id:'crypto:TRC20:USDT',scale:6},id='11111111-1111-4111-8111-111111111111',now=1000000;
const quote:Quote={id,version:1,userId:'owner',environment:'sandbox',side:'sell',correlationId:'fixture',feeScheduleVersion:'reviewed-fees',principal:parseMoney(token,'100'),grossProceeds:parseMoney(fiat,'150000'),fees:[parseMoney(fiat,'50')],spread:parseMoney(fiat,'100'),netProceeds:parseMoney(fiat,'149850'),expiresAt:new Date(now+15000).toISOString(),providerRef:{provider:'approved-partner-fixture',environment:'sandbox',externalId:'fixture-quote'}};
const context={environment:'sandbox' as const,userId:'owner',side:'sell' as const,input:quote.principal,outputUnit:fiat,provider:'approved-partner-fixture',feeScheduleVersion:'reviewed-fees'};
const reader=(q:Quote|null)=>({async findForOwner(){return q;}});
test('only ID/version cross the client boundary; indicative prices and expiry overrides are rejected',()=>{
 assert.deepEqual(quoteReference({id,version:1}),{id,version:1});
 for(const v of [{...quote},{id,version:1,expiresAt:'2099'},{id,version:1,price:'1'},{id,version:1,kind:'indicative'},{id,version:0}])assert.throws(()=>quoteReference(v));
});
test('trusted quote preflight binds owner/environment/version/provider and selected units',async()=>{
 const calls:unknown[][]=[];const result=await storedQuotePreflight({async findForOwner(...args){calls.push(args);return quote;}},{id,version:1},context,now);
 assert.equal(result.available,true);assert.deepEqual(calls,[['sandbox','owner',id,1]]);
 for(const change of [{userId:'stranger'},{environment:'mock' as const},{version:2},{providerRef:undefined},{providerRef:{...quote.providerRef!,provider:'unapproved'}}])assert.equal((await storedQuotePreflight(reader({...quote,...change}),{id,version:1},context,now)).available,false);
 assert.deepEqual(await storedQuotePreflight(reader(quote),{id,version:1},{...context,input:parseMoney(token,'101')},now),{available:false,reason:'input_changed'});
});
test('server clock expires the canonical stored quote and fee/net values must reconcile',async()=>{
 assert.deepEqual(await storedQuotePreflight(reader(quote),{id,version:1},context,now+15000),{available:false,reason:'expired'});
 for(const change of [{netProceeds:parseMoney(fiat,'149851')},{netProceeds:parseMoney({id:'fiat:ZAR',scale:2},'149850')},{feeScheduleVersion:'old'},{expiresAt:'invalid'}])assert.deepEqual(await storedQuotePreflight(reader({...quote,...change}),{id,version:1},context,now),{available:false,reason:'invalid_quote'});
});
