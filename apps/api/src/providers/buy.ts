import {parseMoney,moneyFromMinorUnits,type BuyPair,type BuyEstimate,type Money} from '@bridle/domain';

export interface BuyAdapter {mode:'unavailable'|'mock';pairs:readonly BuyPair[];estimate(pair:BuyPair,input:Money):Promise<BuyEstimate>;validateDestination(pair:BuyPair,address:string,tag:string):Promise<boolean>;}
const assets=[['USDT','Tether',6,['TRC20','BEP20','ERC20','Solana']],['BTC','Bitcoin',8,['Bitcoin']],['ETH','Ethereum',18,['ERC20','Arbitrum','Base']],['BNB','BNB',18,['BEP20']],['SOL','Solana',9,['Solana']],['XRP','XRP',6,['XRPL']]] as const;
export const mockBuyPairs:BuyPair[]=assets.flatMap(([asset,assetName,assetScale,networks])=>networks.flatMap(network=>['NGN','USD'].map(currency=>({
 id:`fixture:${currency}:${asset}:${network}`,asset,assetName,network,country:currency==='NGN'?'NG':'US',currency,fiatScale:2,assetScale,
 minAmount:currency==='NGN'?'1000':'10',maxAmount:currency==='NGN'?'1000000':'10000',estimatedTime:network==='ERC20'?'~ 5 minutes':'~ 2 minutes',
 tagRequired:asset==='XRP',fixtureAddress:`TEST-ONLY:${asset}:${network}:WALLET`,
}))));
export const unavailableBuy:BuyAdapter={mode:'unavailable',pairs:[],async estimate(){throw Error('Buy unavailable');},async validateDestination(){return false;}};
export const mockBuy:BuyAdapter={mode:'mock',pairs:mockBuyPairs,
 async validateDestination(pair,address,tag){return [pair.fixtureAddress,pair.fixtureAddress.replace(':WALLET',':BINANCE')].includes(address)&&(pair.tagRequired?/^[0-9]{1,10}$/.test(tag):tag==='');},
 async estimate(pair,input){
  const dollarPrices={USDT:1n,BTC:68000n,ETH:3200n,BNB:590n,SOL:150n,XRP:1n};
  const price=dollarPrices[pair.asset]*(pair.currency==='NGN'?1566n:1n),unit={id:`fixture:${pair.asset}:${pair.network}`,scale:pair.assetScale};
  const gross=BigInt(input.minorUnits)*10n**BigInt(unit.scale)/(price*10n**BigInt(input.unit.scale));
  const fee=parseMoney(unit,pair.network==='ERC20'?'0.00001':'0.000001'),spread=moneyFromMinorUnits(unit,'0');
  if(gross<=BigInt(fee.minorUnits))throw Error('Amount too small');
  return {kind:'buy_estimate',mode:'mock',pairId:pair.id,principal:input,gross:moneyFromMinorUnits(unit,gross.toString()),fee,spread,net:moneyFromMinorUnits(unit,(gross-BigInt(fee.minorUnits)).toString()),price:price.toString()};
 },
};
