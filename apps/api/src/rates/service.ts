import {calculatorPolicy as policy,multiplyDecimal,type RateCatalog,type IndicativeRate,type RateMode,type CalculatorPair,type OrderSide} from '@bridle/domain';
import {assets,currencies,sampleFiat,sampleUsd} from './catalog.js';
import type {ReferenceReader,ReferenceSnapshot} from '../providers/reference-rates.js';

export interface RatesService {catalog():Promise<RateCatalog>;rate(asset:string,fiat:string,side:OrderSide):Promise<IndicativeRate>;}
export function createRates(options:{mode:RateMode;pairs:CalculatorPair[];reader?:ReferenceReader;now?:()=>number}):RatesService {
  const now=options.now??Date.now;
  let snapshot:ReferenceSnapshot|undefined,refreshAt=0,failed=false,inflight:Promise<void>|undefined;
  // Demand-driven only, with single flight and backoff; no background polling.
  async function load(){
    if(inflight)return inflight;
    if(options.mode!=='reference'||now()<refreshAt)return;
    inflight=(async()=>{refreshAt=now()+policy.refreshMs;
      try{if(!options.reader)throw Error('Reference reader unavailable');snapshot=await options.reader.read();failed=false;}
      catch{failed=true;}
    })().finally(()=>{inflight=undefined;});return inflight;
  }
  const usable=(p:CalculatorPair)=>{
    const a=snapshot?.crypto[p.asset],f=snapshot?.fx[p.fiat];
    return !!a&&!!f&&a.asOf+policy.cryptoExpireMs>now()&&f.asOf+policy.fiatExpireMs>now();
  };
  return {
    async catalog(){await load();
      const pairs=options.mode==='unavailable'?[]:options.pairs.filter(p=>options.mode==='mock'||usable(p));
      return {mode:options.mode,state:options.mode==='unavailable'||options.mode==='reference'&&!snapshot?'unavailable':pairs.length?'ready':'empty',
        pairs,assets:assets.filter(a=>pairs.some(p=>p.asset===a.code)),currencies:currencies.filter(f=>pairs.some(p=>p.fiat===f.code))};
    },
    async rate(asset,fiat,side){await load();const time=now(),pair=options.pairs.find(p=>p.asset===asset&&p.fiat===fiat);
      const base:IndicativeRate={kind:'indicative',tradable:false,mode:options.mode,asset,fiat,side,state:'unavailable',price:null,prices:{buy:null,sell:null},sources:[],updatedAt:null,staleAt:null,expiresAt:null,
        refreshAfter:new Date(Math.max(time,refreshAt)).toISOString(),pricing:options.mode==='mock'?'sample_spread':'market_reference'};
      if(!pair?.sides.includes(side))return {...base,state:'unsupported'};
      if(options.mode==='unavailable')return base;
      if(options.mode==='mock'){
        const prices={buy:pair.sides.includes('buy')?multiplyDecimal(sampleUsd[asset]!,sampleFiat[fiat]!.buy):null,sell:pair.sides.includes('sell')?multiplyDecimal(sampleUsd[asset]!,sampleFiat[fiat]!.sell):null};
        return {...base,state:'fresh',prices,price:prices[side],updatedAt:new Date(time).toISOString(),staleAt:new Date(time+policy.cryptoStaleMs).toISOString(),expiresAt:new Date(time+policy.cryptoExpireMs).toISOString(),refreshAfter:new Date(time+policy.refreshMs).toISOString()};
      }
      if(!usable(pair))return base;
      const a=snapshot!.crypto[asset]!,f=snapshot!.fx[fiat]!,staleAt=Math.min(a.asOf+policy.cryptoStaleMs,f.asOf+policy.fiatStaleMs),expiresAt=Math.min(a.asOf+policy.cryptoExpireMs,f.asOf+policy.fiatExpireMs);
      const price=multiplyDecimal(a.price,f.price);
      return {...base,state:failed||staleAt<=time?'stale':'fresh',price,prices:{buy:pair.sides.includes('buy')?price:null,sell:pair.sides.includes('sell')?price:null},
        updatedAt:new Date(Math.min(a.asOf,f.asOf)).toISOString(),staleAt:new Date(staleAt).toISOString(),expiresAt:new Date(expiresAt).toISOString(),
        sources:[{name:'Powered by CoinGecko',url:'https://www.coingecko.com/en/api',asOf:new Date(a.asOf).toISOString()},{name:'FX by Frankfurter',url:'https://frankfurter.dev/',asOf:new Date(f.asOf).toISOString()}]};
    },
  };
}
