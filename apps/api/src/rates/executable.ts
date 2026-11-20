import {moneyFromMinorUnits,type Environment,type Money,type MonetaryUnit,type OrderSide,type Quote} from '@bridle/domain';

export interface StoredQuoteReader {findForOwner(environment:Environment,userId:string,id:string,version:number):Promise<Quote|null>;}
export interface QuoteReference {id:string;version:number;}
// A client may identify a stored version, never supply its price, fees or expiry.
export function quoteReference(value:unknown):QuoteReference {
  const v=value as Partial<QuoteReference>;
  if(!v||typeof v!=='object'||Object.keys(v).some(k=>k!=='id'&&k!=='version')||typeof v.id!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v.id)||!Number.isSafeInteger(v.version)||v.version!<1)throw Error('Invalid quote reference');
  return {id:v.id,version:v.version!};
}
export type QuotePreflight={available:true;quote:Quote}|{available:false;reason:'quote_unavailable'|'expired'|'input_changed'|'invalid_quote'};
export async function storedQuotePreflight(reader:StoredQuoteReader,reference:QuoteReference,context:{environment:Environment;userId:string;side:OrderSide;input:Money;outputUnit:MonetaryUnit;provider:string;feeScheduleVersion:string},now=Date.now()):Promise<QuotePreflight>{
  const q=await reader.findForOwner(context.environment,context.userId,reference.id,reference.version);
  if(!q||q.id!==reference.id||q.version!==reference.version||q.environment!==context.environment||q.userId!==context.userId||q.side!==context.side||
    !q.providerRef||!q.providerRef.externalId.trim()||q.providerRef.provider!==context.provider||q.providerRef.environment!==context.environment)return {available:false,reason:'quote_unavailable'};
  const expiry=Date.parse(q.expiresAt);
  if(!Number.isFinite(expiry))return {available:false,reason:'invalid_quote'};
  if(expiry<=now)return {available:false,reason:'expired'};
  const sameUnit=(a:MonetaryUnit,b:MonetaryUnit)=>a.id===b.id&&a.scale===b.scale;
  if(!sameUnit(q.principal.unit,context.input.unit)||q.principal.minorUnits!==context.input.minorUnits)return {available:false,reason:'input_changed'};
  try{
    const amounts=[q.principal,q.grossProceeds,q.netProceeds,q.spread,...q.fees];for(const m of amounts)moneyFromMinorUnits(m.unit,m.minorUnits);
    if(q.feeScheduleVersion!==context.feeScheduleVersion||!sameUnit(q.netProceeds.unit,context.outputUnit)||!sameUnit(q.grossProceeds.unit,context.outputUnit)||
      !sameUnit(q.spread.unit,context.outputUnit)||q.fees.some(f=>!sameUnit(f.unit,context.outputUnit))||sameUnit(q.principal.unit,context.outputUnit)||
      BigInt(q.principal.minorUnits)<=0n||BigInt(q.netProceeds.minorUnits)<=0n||BigInt(q.grossProceeds.minorUnits)-BigInt(q.spread.minorUnits)-q.fees.reduce((sum,f)=>sum+BigInt(f.minorUnits),0n)!==BigInt(q.netProceeds.minorUnits))return {available:false,reason:'invalid_quote'};
  }catch{return {available:false,reason:'invalid_quote'};}
  return {available:true,quote:q};
}
// Not wired to a write route. A successful preflight is not KYC authorization or
// a reservation; future acceptance must recheck inside the order DB transaction.
