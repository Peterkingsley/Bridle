import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import type {Pool} from 'pg';
import {moneyFromMinorUnits,type DeliveryCommand,type FundingEvent,type FundingInstructions,type Money} from '@bridle/domain';
export function canonical(value:unknown):string {if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';return JSON.stringify(value);}
export const fingerprint=(v:unknown)=>createHash('sha256').update(canonical(v)).digest('hex');
export function parseFundingEvent(value:unknown):FundingEvent|null{
 try{
  const e=value as FundingEvent,uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  if(!e||Array.isArray(e)||Object.keys(e).sort().join(',')!=='address,amount,commandId,eventId,final,instructionId,kind,network,occurredAt,orderId,paymentReference,providerReference,tag,transactionId'||
   ![e.eventId,e.orderId,e.instructionId].every(v=>typeof v==='string'&&uuid.test(v))||
   !['collection_pending','collection_confirmed','collection_reversed','delivery_confirmed','delivery_failed'].includes(e.kind)||
   typeof e.providerReference!=='string'||!e.providerReference.startsWith('fixture:')||e.providerReference.length>120||typeof e.final!=='boolean'||
   typeof e.occurredAt!=='string'||!Number.isFinite(Date.parse(e.occurredAt)))return null;
  for(const v of [e.commandId,e.address,e.network,e.tag,e.paymentReference,e.transactionId])if(v!==null&&(typeof v!=='string'||v.length>200))return null;
  if(e.commandId!==null&&!uuid.test(e.commandId))return null;
  moneyFromMinorUnits(e.amount.unit,e.amount.minorUnits);return e;
 }catch{return null;}
}
export interface DeliveryLookup {kind:'absent'|'unknown'|'submitted';providerReference?:string;event?:FundingEvent;}
export interface FundingAdapter {
 mode:'mock'|'unavailable';
 instructions(orderId:string,amount:Money,now:number):Promise<FundingInstructions>;
 verify(body:string,headers:Record<string,string|undefined>):Promise<FundingEvent|null>;
 send(command:DeliveryCommand):Promise<{kind:'submitted';providerReference:string}|{kind:'fee_changed'}>;
 lookup(commandId:string):Promise<DeliveryLookup>;
 collection(instructionId:string):Promise<FundingEvent|null>;
}
export const unavailableFunding:FundingAdapter={mode:'unavailable',async instructions(){throw Error('Funding unavailable');},async verify(){return null;},async send(){throw Error('Delivery unavailable');},async lookup(){return {kind:'unknown'};},async collection(){return null;}};
export function createMockFunding(pool:Pool,secret:string,options:{now?:()=>number;fault?:()=> 'none'|'lost_ack'|'outage'|'fee_changed'|'lookup_unknown'}={}):FundingAdapter{
 if(secret.length<32)throw Error('A private fixture event secret is required');const now=options.now??Date.now;
 return {mode:'mock',
  async instructions(orderId,expected,at){if(options.fault?.()==='outage')throw Error('Fixture provider unavailable');return {id:orderId,mode:'mock',providerReference:'fixture:collection:'+orderId,bankName:'Bridle Test Bank',accountName:'BRIDLE TEST ONLY',accountNumber:'TEST-ONLY-NO-BANK-ACCOUNT',paymentReference:'TEST-PAY-'+orderId,expected,issuedAt:new Date(at).toISOString(),expiresAt:new Date(at+900000).toISOString()};},
  async verify(body,headers){const timestamp=headers['x-bridle-funding-timestamp']??'',signature=headers['x-bridle-funding-signature']??'';if(!/^\d{10}$/.test(timestamp)||Math.abs(now()-Number(timestamp)*1000)>300000||!/^[a-f0-9]{64}$/.test(signature))return null;const digest=createHmac('sha256',secret).update(timestamp+'.'+body).digest();if(!timingSafeEqual(digest,Buffer.from(signature,'hex')))return null;try{return parseFundingEvent(JSON.parse(body));}catch{return null;}},
  async send(command){
   const fault=options.fault?.()??'none';if(fault==='fee_changed')return {kind:'fee_changed'};if(fault==='outage')throw Error('Fixture provider unavailable');
   const reference='fixture:withdrawal:'+command.id,hash=fingerprint(command);
   const result=await pool.query<{command_hash:string;provider_reference:string}>(`INSERT INTO bridle.fixture_delivery_records(environment,command_id,command_hash,provider_reference) VALUES('mock',$1,$2,$3) ON CONFLICT(environment,command_id) DO UPDATE SET command_hash=bridle.fixture_delivery_records.command_hash RETURNING command_hash,provider_reference`,[command.id,hash,reference]);
   if(result.rows[0]!.command_hash!==hash)throw Error('Fixture idempotency conflict');if(fault==='lost_ack')throw Error('Fixture acknowledgment lost');return {kind:'submitted',providerReference:result.rows[0]!.provider_reference};
  },
  async lookup(id){if(options.fault?.()==='lookup_unknown')return {kind:'unknown'};const r=(await pool.query<{provider_reference:string;event:FundingEvent|null}>("SELECT * FROM bridle.fixture_delivery_records WHERE environment='mock' AND command_id=$1",[id])).rows[0];return r?{kind:'submitted',providerReference:r.provider_reference,event:r.event??undefined}:{kind:'absent'};},
  async collection(id){return (await pool.query<{event:FundingEvent}>("SELECT event FROM bridle.fixture_collection_records WHERE environment='mock' AND instruction_id=$1",[id])).rows[0]?.event??null;},
 };
}
