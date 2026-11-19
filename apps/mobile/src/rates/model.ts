import {decimalParts,estimateAmount,type RateCatalog,type IndicativeRate,type OrderSide} from '@bridle/domain';
const code=(v:unknown)=>typeof v==='string'&&/^[A-Z0-9]{2,12}$/.test(v);
const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const mode=(v:unknown)=>['mock','reference','unavailable'].includes(String(v));
export function checkedRateCatalog(value:unknown):RateCatalog {
  const v=value as RateCatalog;
  if(!v||!mode(v.mode)||!['ready','empty','unavailable'].includes(v.state)||!Array.isArray(v.assets)||!Array.isArray(v.currencies)||!Array.isArray(v.pairs))throw Error('Rates unavailable');
  for(const a of v.assets){if(!code(a.code)||typeof a.name!=='string'||!Number.isInteger(a.scale)||a.scale<0||a.scale>18||!Array.isArray(a.presets)||a.presets.some(p=>{try{return decimalParts(p).integer<=0n||decimalParts(p).scale>a.scale;}catch{return true;}}))throw Error('Invalid asset');}
  for(const f of v.currencies){if(!code(f.code)||!Number.isInteger(f.scale)||f.scale<0||f.scale>18||[f.name,f.country,f.symbol].some(s=>typeof s!=='string'||s.length>100))throw Error('Invalid currency');}
  if(new Set(v.assets.map(a=>a.code)).size!==v.assets.length||new Set(v.currencies.map(f=>f.code)).size!==v.currencies.length)throw Error('Duplicate currency');
  for(const p of v.pairs){if(!v.assets.some(a=>a.code===p.asset)||!v.currencies.some(f=>f.code===p.fiat)||!Array.isArray(p.sides)||!p.sides.length||p.sides.some(s=>s!=='buy'&&s!=='sell'))throw Error('Invalid pair');}
  if(v.state!=='ready'&&v.pairs.length||v.state==='ready'&&!v.pairs.length)throw Error('Invalid catalog state');
  return v;
}
export function checkedIndicative(value:unknown,asset:string,fiat:string,side:OrderSide):IndicativeRate {
  const v=value as IndicativeRate;
  if(!v||v.kind!=='indicative'||v.tradable!==false||!mode(v.mode)||v.asset!==asset||v.fiat!==fiat||v.side!==side||!['fresh','stale','unavailable','unsupported'].includes(v.state)||!date(v.refreshAfter)||!Array.isArray(v.sources)||!v.prices||!['sample_spread','market_reference'].includes(v.pricing))throw Error('Invalid rate');
  for(const p of [v.price,v.prices.buy,v.prices.sell]){if(p===null)continue;try{if(typeof p!=='string'||decimalParts(p).integer<=0n)throw Error();}catch{throw Error('Invalid price');}}
  if(v.state==='fresh'||v.state==='stale'){
    if(!v.price||v.prices[side]!==v.price||!date(v.updatedAt)||!date(v.staleAt)||!date(v.expiresAt)||Date.parse(v.updatedAt!)>Date.parse(v.staleAt!)||Date.parse(v.staleAt!)>Date.parse(v.expiresAt!))throw Error('Invalid rate times');
  }else if(v.price!==null||v.prices.buy!==null||v.prices.sell!==null)throw Error('Unavailable price');
  for(const s of v.sources)if(typeof s.name!=='string'||!date(s.asOf))throw Error('Invalid source');
  return v;
}
export function rateState(rate:IndicativeRate|undefined,now:number){
  if(!rate)return 'unavailable';
  if(rate.expiresAt&&Date.parse(rate.expiresAt)<=now)return 'unavailable';
  return rate.state==='fresh'&&rate.staleAt&&Date.parse(rate.staleAt)<=now?'stale':rate.state;
}
export function compatiblePair(catalog:RateCatalog,side:OrderSide,asset:string,fiat:string){
  return catalog.pairs.find(p=>p.asset===asset&&p.fiat===fiat&&p.sides.includes(side))??
    catalog.pairs.find(p=>p.asset===asset&&p.sides.includes(side))??catalog.pairs.find(p=>p.fiat===fiat&&p.sides.includes(side))??catalog.pairs.find(p=>p.sides.includes(side));
}
export function calculateEstimate(catalog:RateCatalog,rate:IndicativeRate|undefined,amount:string,now:number):{result:string;error?:string}{
  if(!rate||!['fresh','stale'].includes(rateState(rate,now))||!rate.price)return {result:'—'};
  const asset=catalog.assets.find(a=>a.code===rate.asset),fiat=catalog.currencies.find(f=>f.code===rate.fiat);
  if(!asset||!fiat)return {result:'—'};
  const inputScale=rate.side==='sell'?asset.scale:fiat.scale;
  if(!amount)return {result:'—'};
  try{return {result:estimateAmount(amount,rate.price,rate.side,inputScale,rate.side==='sell'?fiat.scale:asset.scale)};}
  catch{return {result:'—',error:`Enter a plain positive number with up to ${inputScale} decimal places.`};}
}
