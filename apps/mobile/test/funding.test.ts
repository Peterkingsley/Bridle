import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {FundingSummary} from '@bridle/domain';
import {checkedFunding} from '../src/funding/model';
const id='f507b298-3061-4f4d-8f26-d2b425c7bada',time='2026-11-20T09:00:00.000Z';
const paid={unit:{id:'fixture:NGN',scale:2},minorUnits:'10000000'},output={unit:{id:'fixture:USDT:TRC20',scale:6},minorUnits:'63856959'};
const waiting:FundingSummary={mode:'mock',order:{id,side:'buy',status:'awaiting_fiat',revision:1,updatedAt:time},state:'waiting',instructions:{id,mode:'mock',providerReference:'fixture:collection',bankName:'Test Bank',accountName:'TEST ONLY',accountNumber:'TEST-ONLY-NO-BANK-ACCOUNT',paymentReference:'TEST-PAY-'+id,expected:paid,issuedAt:time,expiresAt:'2026-11-20T09:15:00Z'},reportedAt:time,exception:null,asset:'USDT',network:'TRC20',address:'TEST-ONLY:USDT:TRC20:WALLET',tag:'',output,withdrawalReference:null,receipt:null,serverTime:time};
test('acknowledgment, wrong order and plausible bank details never validate as delivered funds',()=>{
 assert.equal(checkedFunding(waiting,id).state,'waiting');assert.throws(()=>checkedFunding(waiting,'another-order'));assert.throws(()=>checkedFunding({...waiting,state:'completed'},id));assert.throws(()=>checkedFunding({...waiting,instructions:{...waiting.instructions!,accountNumber:'0123456789'}},id));
});
test('success requires a final receipt matching frozen payment, destination, network and withdrawal',()=>{
 const value:FundingSummary={...waiting,state:'completed',order:{...waiting.order,status:'completed',revision:4},withdrawalReference:'fixture:withdrawal',receipt:{mode:'mock',orderId:id,paid,delivered:output,asset:'USDT',network:'TRC20',address:waiting.address,tag:'',paymentReference:waiting.instructions!.paymentReference,collectionReference:'fixture:transfer',withdrawalReference:'fixture:withdrawal',transactionId:'TEST-TX:delivery',completedAt:time}};
 assert.equal(checkedFunding(value,id).state,'completed');for(const patch of [{network:'ERC20'},{address:'OTHER'},{delivered:{...output,minorUnits:'1'}},{paid:{...paid,minorUnits:'1'}},{withdrawalReference:'other'},{transactionId:''}])assert.throws(()=>checkedFunding({...value,receipt:{...value.receipt!,...patch}},id));assert.throws(()=>checkedFunding({...value,order:{...value.order,status:'crypto_delivery'}},id));
});
