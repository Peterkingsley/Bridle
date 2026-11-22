import {parseMoney,moneyFromMinorUnits,type SellPair,type SellEstimate,type Money} from '@bridle/domain';
import {mockBuyPairs} from './buy.js';
export interface PreparedSellIntent {mode:'mock';orderId:string;asset:string;network:string;expected:Money;providerReference:string;}
export interface SellAdapter {mode:'unavailable'|'mock';pairs:readonly SellPair[];estimate(pair:SellPair,input:Money):Promise<SellEstimate>;prepareIntent(orderId:string,pair:SellPair,input:Money):Promise<PreparedSellIntent>;}
const limits={USDT:['10','100000'],BTC:['0.0001','1'],ETH:['0.001','100'],BNB:['0.01','1000'],SOL:['0.1','10000'],XRP:['10','100000']} as const;
// This is an explicitly synthetic capability matrix, not inferred provider coverage.
export const mockSellPairs:SellPair[]=mockBuyPairs.map(p=>({id:'fixture:sell:'+p.currency+':'+p.asset+':'+p.network,asset:p.asset,assetName:p.assetName,network:p.network,country:p.country,currency:p.currency,fiatScale:p.fiatScale,assetScale:p.assetScale,minAmount:limits[p.asset][0],maxAmount:limits[p.asset][1],estimatedTime:p.estimatedTime}));
export const unavailableSell:SellAdapter={mode:'unavailable',pairs:[],async estimate(){throw Error('Sell unavailable');},async prepareIntent(){throw Error('Deposit intent unavailable');}};
export const mockSell:SellAdapter={mode:'mock',pairs:mockSellPairs,
 async estimate(pair,input){const prices={USDT:1n,BTC:68000n,ETH:3200n,BNB:590n,SOL:150n,XRP:1n},price=prices[pair.asset]*(pair.currency==='NGN'?1551n:1n),unit={id:'fixture:'+pair.currency,scale:pair.fiatScale};
  const gross=BigInt(input.minorUnits)*price*10n**BigInt(unit.scale)/10n**BigInt(input.unit.scale),fee=parseMoney(unit,pair.currency==='NGN'?(pair.network==='ERC20'?'150':'1'):(pair.network==='ERC20'?'1':'0.01')),spread=moneyFromMinorUnits(unit,'0');
  if(gross<=BigInt(fee.minorUnits))throw Error('Amount too small');return {kind:'sell_estimate',mode:'mock',pairId:pair.id,principal:input,gross:moneyFromMinorUnits(unit,gross.toString()),fee,spread,net:moneyFromMinorUnits(unit,(gross-BigInt(fee.minorUnits)).toString()),price:price.toString()};
 },
 async prepareIntent(orderId,pair,expected){return {mode:'mock',orderId,asset:pair.asset,network:pair.network,expected,providerReference:'fixture:deposit-intent:'+orderId};},
};
