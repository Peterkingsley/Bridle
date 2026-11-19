import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createApp} from '../src/app.js';
import {readConfig} from '../src/config.js';
import type {HomeOverview} from '@bridle/domain';

const overview=(userId:string):HomeOverview=>({userId,dataMode:'account',state:'empty',updatedAt:new Date().toISOString(),summary:{volume:'$0.00',tier:null,experience:null,growth:null,level:null}});
test('Home reads require a session, bind the owner/environment and reject client-selected owners',async()=>{
 const calls:Array<[string,string]>=[];
 const app=createApp(readConfig({BRIDLE_ENV:'sandbox'}),{sessions:{async resolve(r){return r.headers.authorization==='Bearer test-owner'?{userId:'owner',sessionId:'session'}:null;}},
  homeOverview:{async forOwner(env,id){calls.push([env,id]);return overview(id);}}});
 try{
  assert.equal((await app.inject({url:'/v1/home',headers:{'x-user-id':'owner'}})).statusCode,401);assert.equal(calls.length,0);
  assert.equal((await app.inject({url:'/v1/home?userId=stranger',headers:{authorization:'Bearer test-owner'}})).statusCode,400);assert.equal(calls.length,0);
  const response=await app.inject({url:'/v1/home',headers:{authorization:'Bearer test-owner','x-user-id':'stranger'}});
  assert.equal(response.statusCode,200);assert.equal(response.headers['cache-control'],'no-store');assert.equal(response.json().userId,'owner');assert.deepEqual(calls,[['sandbox','owner']]);
  assert.equal(response.json().summary.experience,null);assert.equal(response.json().dataMode,'account');
 }finally{await app.close();}
});
test('Home provider absence and ownership errors do not fall back to design totals',async()=>{
 for(const reader of [undefined,{async forOwner(){return overview('stranger');}},{async forOwner(){throw Error('private upstream detail');}}]){
  const app=createApp(readConfig({}),{sessions:{async resolve(){return {userId:'owner',sessionId:'session'};}},homeOverview:reader});
  try{const response=await app.inject('/v1/home');assert.ok([500,503].includes(response.statusCode));assert.equal(response.json().summary,undefined);assert.ok(!response.body.includes('private upstream detail'));assert.ok(!response.body.includes('3,519'));}finally{await app.close();}
 }
});
