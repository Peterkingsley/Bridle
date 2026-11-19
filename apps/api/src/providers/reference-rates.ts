import {decimalParts} from '@bridle/domain';
import {coinIds} from '../rates/catalog.js';
export interface ReferencePoint {price:string;asOf:number;}
export interface ReferenceSnapshot {crypto:Record<string,ReferencePoint>;fx:Record<string,ReferencePoint>;}
export interface ReferenceReader {read():Promise<ReferenceSnapshot>;}

export function createReferenceReader(options:{assets:string[];fiats:string[];apiKey?:string;fetcher?:typeof fetch;now?:()=>number}):ReferenceReader {
  const fetcher=options.fetcher??fetch,now=options.now??Date.now;
  async function json(url:string,headers?:Record<string,string>):Promise<unknown>{
    const response=await fetcher(url,{headers:{Accept:'application/json',...headers},signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error('Reference source unavailable');return response.json();
  }
  function positive(value:unknown):string|undefined {
    const text=typeof value==='number'?String(value):typeof value==='string'?value:'';
    try{return decimalParts(text).integer>0n?text:undefined;}catch{return undefined;}
  }
  return {async read(){
    if(!options.assets.length||!options.fiats.length)return {crypto:{},fx:{}};
    const ids=options.assets.map(a=>coinIds[a]);if(ids.some(id=>!id))throw Error('Unmapped reference asset');
    const [cryptoResult,fxResult]=await Promise.all([
      json('https://api.coingecko.com/api/v3/simple/price?'+new URLSearchParams({ids:ids.join(','),vs_currencies:'usd',include_last_updated_at:'true',precision:'8'}),options.apiKey?{'x-cg-demo-api-key':options.apiKey}:undefined),
      json('https://api.frankfurter.dev/v2/rates?'+new URLSearchParams({base:'USD',quotes:options.fiats.join(',')})),
    ]);
    if(!cryptoResult||typeof cryptoResult!=='object'||Array.isArray(cryptoResult)||!Array.isArray(fxResult))throw Error('Invalid reference snapshot');
    const crypto:ReferenceSnapshot['crypto']={},fx:ReferenceSnapshot['fx']={};
    for(const asset of options.assets){
      const row=(cryptoResult as Record<string,{usd?:unknown;last_updated_at?:unknown}>)[coinIds[asset]!],price=positive(row?.usd);
      const asOf=typeof row?.last_updated_at==='number'?row.last_updated_at*1000:NaN;
      if(price&&Number.isFinite(asOf)&&asOf>0&&asOf<=now()+60000)crypto[asset]={price,asOf};
    }
    for(const row of fxResult){
      if(!row||typeof row!=='object'||row.base!=='USD'||!options.fiats.includes(row.quote)||typeof row.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date))continue;
      const price=positive(row.rate),asOf=Date.parse(row.date+'T00:00:00Z');
      if(price&&Number.isFinite(asOf)&&asOf>0&&asOf<=now()+60000)fx[row.quote]={price,asOf};
    }
    // Missing/invalid observations are omitted. They never become zero or USDT=1.
    return {crypto,fx};
  }};
}
