import {randomUUID} from 'node:crypto';
import type {Pool,PoolClient} from 'pg';
import {decimalParts,parseMoney,type BuyDraft,type BuyDraftInput,type BuyPair,type BuyQuote,type BuyErrorCode,type Quote,type Money,type OrderProjection,type SavedBankAccount} from '@bridle/domain';
import type {Environment} from '../auth/shared.js';
import type {VerificationService} from '../kyc/service.js';
import type {BuyAdapter} from '../providers/buy.js';
import {storedQuotePreflight} from '../rates/executable.js';
export class BuyError extends Error {constructor(public code:BuyErrorCode){super(code);}}
type Row={id:string;user_id:string;revision:number;confirmation_key:string;pair_id:string;amount:string;address:string;destination_tag:string;bank_account_id:string|null;quote_id:string|null;quote_version:number|null;order_id:string|null};
export function createBuy(pool:Pool,options:{environment:Environment;adapter:BuyAdapter;verification?:VerificationService;now?:()=>number}){
 const {environment,adapter,verification}=options,now=options.now??Date.now;
 if(adapter.mode==='mock'&&environment!=='mock')throw Error('Buy fixtures require the mock environment.');
 const ready=()=>{if(adapter.mode!=='mock'||!verification)throw new BuyError('BUY_UNAVAILABLE');return verification;};
 const catalog=async()=>({mode:adapter.mode,available:adapter.mode==='mock',pairs:[...adapter.pairs]});
 const gated=<T>(owner:string,work:(db:PoolClient)=>Promise<T>)=>ready().withTradeEligibility(owner,'quote_acceptance',work);
 function pair(id:string){const p=adapter.pairs.find(p=>p.id===id);if(!p)throw new BuyError('BUY_UNSUPPORTED');return p;}
 function principal(p:BuyPair,value:string){
  try{const unit={id:'fixture:'+p.currency,scale:p.fiatScale},m=parseMoney(unit,value);if(BigInt(m.minorUnits)<BigInt(parseMoney(unit,p.minAmount).minorUnits)||BigInt(m.minorUnits)>BigInt(parseMoney(unit,p.maxAmount).minorUnits))throw Error();return m;}
  catch{throw new BuyError('BUY_INVALID_AMOUNT');}
 }
 async function owned(db:Pick<Pool,'query'>,owner:string,id:string,lock=false){const r=(await db.query<Row>('SELECT * FROM bridle.buy_drafts WHERE environment=$1 AND user_id=$2 AND id=$3'+(lock?' FOR UPDATE':''),[environment,owner,id])).rows[0];if(!r)throw new BuyError('BUY_NOT_FOUND');return r;}
 async function bank(db:Pick<Pool,'query'>,owner:string,id:string|null,p:BuyPair,lock=false):Promise<SavedBankAccount|null>{
  if(!id)return null;
  const r=(await db.query<{id:string;bank_id:string;bank_name:string;account_name:string;last_four:string;is_default:boolean}>(`SELECT * FROM bridle.bank_accounts WHERE environment=$1 AND user_id=$2 AND id=$3 AND country=$4 AND currency=$5 AND status='verified' AND mode='mock'`+(lock?' FOR SHARE':''),[environment,owner,id,p.country,p.currency])).rows[0];
  if(!r)throw new BuyError('BUY_INVALID_BANK');return {id:r.id,bankId:r.bank_id,bankName:r.bank_name,accountName:r.account_name,maskedNumber:'•••• '+r.last_four,isDefault:r.is_default,mode:'mock',status:'verified',country:p.country,currency:p.currency};
 }
 async function quoteIn(db:Pick<Pool,'query'>,owner:string,id:string,version:number):Promise<BuyQuote|null>{
  const r=(await db.query<{id:string;version:number;user_id:string;correlation_id:string;fee_schedule_version:string;principal:Money;gross_proceeds:Money;fees:Money[];spread:Money;net_proceeds:Money;expires_at:Date;provider:string;provider_quote_id:string;price:string;pair_id:string;draft_revision:number}>(`SELECT q.*,l.price,l.pair_id,l.draft_revision FROM bridle.quote_snapshots q JOIN bridle.buy_quote_links l ON (q.environment,q.id,q.version)=(l.environment,l.quote_id,l.quote_version) WHERE q.environment=$1 AND q.user_id=$2 AND q.id=$3 AND q.version=$4`,[environment,owner,id,version])).rows[0];
  if(!r)return null;
  return {mode:'mock',price:r.price,pairId:r.pair_id,draftRevision:r.draft_revision,snapshot:{id:r.id,version:r.version,environment,userId:r.user_id,side:'buy',correlationId:r.correlation_id,feeScheduleVersion:r.fee_schedule_version,principal:r.principal,grossProceeds:r.gross_proceeds,fees:r.fees,spread:r.spread,netProceeds:r.net_proceeds,expiresAt:r.expires_at.toISOString(),providerRef:{provider:r.provider,environment,externalId:r.provider_quote_id}}};
 }
 async function orderIn(db:Pick<Pool,'query'>,owner:string,id:string):Promise<OrderProjection|null>{const r=(await db.query<{id:string;side:'buy';status:OrderProjection['status'];revision:number;updated_at:Date}>('SELECT * FROM bridle.orders WHERE environment=$1 AND user_id=$2 AND id=$3',[environment,owner,id])).rows[0];return r?{id:r.id,side:r.side,status:r.status,revision:r.revision,updatedAt:r.updated_at.toISOString()}:null;}
 async function view(db:Pick<Pool,'query'>,r:Row):Promise<BuyDraft>{return {id:r.id,revision:r.revision,mode:'mock',confirmationKey:r.confirmation_key,pairId:r.pair_id,amount:r.amount,address:r.address,tag:r.destination_tag,bankAccountId:r.bank_account_id,quote:r.quote_id?await quoteIn(db,r.user_id,r.quote_id,r.quote_version!):null,bank:r.bank_account_id?await bank(db,r.user_id,r.bank_account_id,pair(r.pair_id)):null,order:r.order_id?await orderIn(db,r.user_id,r.order_id):null};}
 async function get(owner:string,id?:string){ready();if(id)return view(pool,await owned(pool,owner,id));const r=(await pool.query<Row>('SELECT * FROM bridle.buy_drafts WHERE environment=$1 AND user_id=$2 ORDER BY (order_id IS NULL) DESC,updated_at DESC,id DESC LIMIT 1',[environment,owner])).rows[0];if(!r)throw new BuyError('BUY_NOT_FOUND');return view(pool,r);}
 async function create(owner:string){return gated(owner,async db=>{
  const current=(await db.query<Row>('SELECT * FROM bridle.buy_drafts WHERE environment=$1 AND user_id=$2 AND order_id IS NULL FOR UPDATE',[environment,owner])).rows[0];if(current)return view(db,current);
  const r=(await db.query<Row>(`INSERT INTO bridle.buy_drafts(environment,id,user_id,mode,confirmation_key,updated_at) VALUES($1,$2,$3,'mock',$4,$5) RETURNING *`,[environment,randomUUID(),owner,randomUUID(),new Date(now())])).rows[0]!;return view(db,r);
 });}
 async function update(owner:string,id:string,revision:number,input:BuyDraftInput){return gated(owner,async db=>{
  const r=await owned(db,owner,id,true);if(r.revision!==revision||r.order_id)throw new BuyError('BUY_CONFLICT');const p=pair(input.pairId);
  if(input.address&&!(await adapter.validateDestination(p,input.address,input.tag)))throw new BuyError('BUY_INVALID_DESTINATION');
  if(input.bankAccountId)await bank(db,owner,input.bankAccountId,p,true);
  const next=(await db.query<Row>(`UPDATE bridle.buy_drafts SET revision=revision+1,pair_id=$1,amount=$2,address=$3,destination_tag=$4,bank_account_id=$5,quote_id=NULL,quote_version=NULL,updated_at=$6 WHERE environment=$7 AND id=$8 RETURNING *`,[p.id,input.amount,input.address,input.tag,input.bankAccountId,new Date(now()),environment,id])).rows[0]!;return view(db,next);
 });}
 async function estimate(owner:string,pairId:string,amount:string){return gated(owner,async()=>{const p=pair(pairId);try{return await adapter.estimate(p,principal(p,amount));}catch(error){if(error instanceof BuyError)throw error;throw new BuyError('BUY_UNAVAILABLE');}});}
 async function issue(owner:string,id:string,revision:number){return gated(owner,async db=>{
  const r=await owned(db,owner,id,true);if(r.revision!==revision||r.order_id)throw new BuyError('BUY_CONFLICT');const p=pair(r.pair_id),input=principal(p,r.amount);
  if(!(await adapter.validateDestination(p,r.address,r.destination_tag)))throw new BuyError('BUY_INVALID_DESTINATION');if(!await bank(db,owner,r.bank_account_id,p,true))throw new BuyError('BUY_INVALID_BANK');
  const count=await db.query<{count:string}>('SELECT count(*) FROM bridle.buy_quote_links WHERE environment=$1 AND user_id=$2 AND issued_at>$3',[environment,owner,new Date(now()-3600000)]);if(Number(count.rows[0]!.count)>=50)throw new BuyError('BUY_QUOTE_LIMIT');
  let e;try{e=await adapter.estimate(p,input);}catch{throw new BuyError('BUY_UNAVAILABLE');}
  const q:Quote={id:randomUUID(),version:1,environment,userId:owner,side:'buy',correlationId:randomUUID(),feeScheduleVersion:'buy-fixture-v1',principal:input,grossProceeds:e.gross,fees:[e.fee],spread:e.spread,netProceeds:e.net,expiresAt:new Date(now()+120000).toISOString(),providerRef:{provider:'fixture-buy',environment,externalId:'fixture:'+randomUUID()}};
  const pre=await storedQuotePreflight({async findForOwner(){return q;}},{id:q.id,version:q.version},{environment,userId:owner,side:'buy',input,outputUnit:{id:`fixture:${p.asset}:${p.network}`,scale:p.assetScale},provider:'fixture-buy',feeScheduleVersion:'buy-fixture-v1'},now());
  if(!pre.available||e.kind!=='buy_estimate'||e.mode!=='mock'||e.pairId!==p.id||!/^([1-9][0-9]*)(\.[0-9]+)?$/.test(e.price))throw new BuyError('BUY_UNAVAILABLE');
  try{const price=decimalParts(e.price);const expected=BigInt(input.minorUnits)*10n**BigInt(p.assetScale+price.scale)/(price.integer*10n**BigInt(p.fiatScale));if(expected!==BigInt(e.gross.minorUnits))throw Error();}catch{throw new BuyError('BUY_UNAVAILABLE');}
  for(const unit of [input.unit,e.net.unit]){const found=await db.query<{scale:number}>('SELECT scale FROM bridle.monetary_units WHERE environment=$1 AND id=$2',[environment,unit.id]);if(found.rowCount&&found.rows[0]!.scale!==unit.scale)throw new BuyError('BUY_UNAVAILABLE');if(!found.rowCount)await db.query('INSERT INTO bridle.monetary_units VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[environment,unit.id,unit.scale]);}
  await db.query(`INSERT INTO bridle.quote_snapshots(environment,id,version,user_id,side,correlation_id,fee_schedule_version,principal,gross_proceeds,fees,spread,net_proceeds,provider,provider_quote_id,expires_at) VALUES($1,$2,1,$3,'buy',$4,$5,$6,$7,$8,$9,$10,'fixture-buy',$11,$12)`,[environment,q.id,owner,q.correlationId,q.feeScheduleVersion,q.principal,q.grossProceeds,JSON.stringify(q.fees),q.spread,q.netProceeds,q.providerRef!.externalId,new Date(q.expiresAt)]);
  await db.query('INSERT INTO bridle.buy_quote_links VALUES($1,$2,1,$3,$4,$5,$6,$7,$8)',[environment,q.id,owner,id,r.revision,p.id,e.price,new Date(now())]);
  await db.query('UPDATE bridle.buy_drafts SET quote_id=$1,quote_version=1,updated_at=$2 WHERE environment=$3 AND id=$4',[q.id,new Date(now()),environment,id]);
  return view(db,await owned(db,owner,id));
 });}
 async function confirm(owner:string,id:string,input:{revision:number;quoteId:string;quoteVersion:number;idempotencyKey:string}){return gated(owner,async db=>{
  const r=await owned(db,owner,id,true);
  const prior=(await db.query<{draft_id:string;draft_revision:number;quote_id:string;quote_version:number;order_id:string}>('SELECT * FROM bridle.buy_confirmations WHERE environment=$1 AND user_id=$2 AND (idempotency_key=$3 OR draft_id=$4)',[environment,owner,input.idempotencyKey,id])).rows;
  if(prior.length){if(prior.length!==1||prior[0]!.draft_id!==id||prior[0]!.draft_revision!==input.revision||prior[0]!.quote_id!==input.quoteId||prior[0]!.quote_version!==input.quoteVersion)throw new BuyError('BUY_CONFLICT');return view(db,r);}
  if(r.order_id||r.revision!==input.revision)throw new BuyError('BUY_CONFLICT');if(r.quote_id!==input.quoteId||r.quote_version!==input.quoteVersion)throw new BuyError('BUY_QUOTE_CHANGED');
  const p=pair(r.pair_id),q=await quoteIn(db,owner,input.quoteId,input.quoteVersion);
  if(!q||q.draftRevision!==r.revision||q.pairId!==p.id)throw new BuyError('BUY_QUOTE_CHANGED');
  const pre=await storedQuotePreflight({async findForOwner(){return q.snapshot;}},{id:input.quoteId,version:input.quoteVersion},{environment,userId:owner,side:'buy',input:principal(p,r.amount),outputUnit:{id:`fixture:${p.asset}:${p.network}`,scale:p.assetScale},provider:'fixture-buy',feeScheduleVersion:'buy-fixture-v1'},now());
  if(!pre.available)throw new BuyError(pre.reason==='expired'?'BUY_QUOTE_EXPIRED':'BUY_QUOTE_CHANGED');
  if(!(await adapter.validateDestination(p,r.address,r.destination_tag)))throw new BuyError('BUY_INVALID_DESTINATION');if(!await bank(db,owner,r.bank_account_id,p,true))throw new BuyError('BUY_INVALID_BANK');
  const orderId=randomUUID();await db.query(`INSERT INTO bridle.orders(environment,id,user_id,side,correlation_id,quote_id,quote_version,cause) VALUES($1,$2,$3,'buy',$4,$5,$6,'fixture:buy_confirmed')`,[environment,orderId,owner,q.snapshot.correlationId,q.snapshot.id,q.snapshot.version]);
  await db.query(`UPDATE bridle.orders SET status='awaiting_fiat',revision=revision+1,cause='fixture:ready_for_funding' WHERE environment=$1 AND id=$2`,[environment,orderId]);
  await db.query('INSERT INTO bridle.buy_confirmations VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[environment,owner,input.idempotencyKey,id,r.revision,q.snapshot.id,q.snapshot.version,orderId]);
  await db.query('UPDATE bridle.buy_drafts SET order_id=$1,updated_at=$2 WHERE environment=$3 AND id=$4',[orderId,new Date(now()),environment,id]);return view(db,await owned(db,owner,id));
 });}
 return {catalog,get,create,update,estimate,issue,confirm};
}
export type BuyService=ReturnType<typeof createBuy>;
