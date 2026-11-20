import assert from 'node:assert/strict';
import {test} from 'node:test';
import {changeBuyPair,buyAmountError,displayBuyMoney} from '../src/buy/model';
import type {BuyPair} from '@bridle/domain';
const pair:BuyPair={id:'fixture:NGN:USDT:TRC20',asset:'USDT',assetName:'Tether',network:'TRC20',country:'NG',currency:'NGN',fiatScale:2,assetScale:6,minAmount:'1000',maxAmount:'1000000',tagRequired:false,estimatedTime:'~ 2 minutes',fixtureAddress:'TEST-ONLY:USDT:TRC20:WALLET'};
test('network and asset changes clear incompatible destination details; scope changes clear payment account',()=>{
 const input={pairId:pair.id,amount:'100000',address:pair.fixtureAddress,tag:'123',bankAccountId:'bank'};
 const network=changeBuyPair(input,{...pair,id:'other',network:'ERC20'},pair);assert.equal(network.address,'');assert.equal(network.tag,'');assert.equal(network.bankAccountId,'bank');assert.equal(network.amount,input.amount);
 const fiat=changeBuyPair(input,{...pair,id:'usd',country:'US',currency:'USD'},pair);assert.equal(fiat.bankAccountId,null);assert.equal(fiat.address,input.address);
 assert.deepEqual(input,{pairId:pair.id,amount:'100000',address:pair.fixtureAddress,tag:'123',bankAccountId:'bank'});
});
test('Buy input and output precision never pass through binary floating-point amounts',()=>{
 assert.equal(buyAmountError(pair,'1000.01'),'');for(const value of ['0','-1','1e5','1000.001','1000000.01'])assert.notEqual(buyAmountError(pair,value),'');
 assert.equal(displayBuyMoney({unit:{id:'fixture:ETH:ERC20',scale:18},minorUnits:'12345678901234567890123456789'}),'12345678901.234567890123456789');
});
