import {randomUUID} from 'node:crypto';
import type {Pool,PoolClient} from 'pg';
import type {DeliveryCommand,FundingEvent,FundingException,FundingErrorCode,FundingInstructions,FundingReceipt,FundingSummary,Money,OrderProjection,BuyPair} from '@bridle/domain';
import {transaction,type Environment} from '../auth/shared.js';
import type {VerificationService} from '../kyc/service.js';
import {fingerprint,parseFundingEvent,type FundingAdapter} from '../providers/funding.js';
import {mockBuy} from '../providers/buy.js';
export class FundingError extends Error{constructor(public code:FundingErrorCode){super(code);}}
type Context={id:string;user_id:string;status:OrderProjection['status'];revision:number;updated_at:Date;correlation_id:string;principal:Money;net_proceeds:Money;fees:Money[];pair_id:string;address:string;destination_tag:string;pair:BuyPair};
type Funding={instructions:FundingInstructions;reported_at:Date|null;exception:FundingException|null;collection_reference:string|null;collection_entry_id:string|null;delivery_entry_id:string|null;receipt:FundingReceipt|null};
type Job={id:string;order_id:string;command:DeliveryCommand;command_hash:string;state:'ready'|'dispatching'|'unknown'|'submitted'|'completed'|'failed'|'review';attempts:number;checks:number;claim_token:string|null;provider_reference:string|null};
const sameMoney=(a:Money,b:Money)=>a.unit.id===b.unit.id&&a.unit.scale===b.unit.scale&&a.minorUnits===b.minorUnits;
export function createFunding(pool:Pool,options:{environment:Environment;adapter:FundingAdapter;verification?:VerificationService;now?:()=>number}){
 const {environment,adapter,verification}=options,now=options.now??Date.now;
 if(adapter.mode==='mock'&&environment!=='mock')throw Error('Funding fixtures require the mock environment.');
 const ready=()=>{if(adapter.mode!=='mock'||!verification)throw new FundingError('FUNDING_UNAVAILABLE');return verification;};
 async function context(db:PoolClient,id:string,owner?:string):Promise<Context>{
  const r=(await db.query<Omit<Context,'pair'>>(`SELECT o.*,q.principal,q.net_proceeds,q.fees,d.pair_id,d.address,d.destination_tag FROM bridle.orders o JOIN bridle.quote_snapshots q ON (o.environment,o.quote_id,o.quote_version)=(q.environment,q.id,q.version) JOIN bridle.buy_drafts d ON (d.environment,d.order_id)=(o.environment,o.id) WHERE o.environment=$1 AND o.id=$2 AND o.side='buy' AND ($3::text IS NULL OR o.user_id=$3) FOR UPDATE OF o,d`,[environment,id,owner??null])).rows[0];
  const pair=mockBuy.pairs.find(p=>p.id===r?.pair_id);if(!r||!pair)throw new FundingError('FUNDING_NOT_FOUND');return {...r,pair};
 }
 const record=async(db:PoolClient,id:string)=>(await db.query<Funding>('SELECT * FROM bridle.buy_funding WHERE environment=$1 AND order_id=$2 FOR UPDATE',[environment,id])).rows[0];
 const jobFor=async(db:PoolClient,id:string)=>(await db.query<Job>('SELECT * FROM bridle.delivery_jobs WHERE environment=$1 AND order_id=$2 FOR UPDATE',[environment,id])).rows[0];
 async function transition(db:PoolClient,c:Context,status:Context['status'],cause:string){if(c.status===status)return;const r=await db.query<{updated_at:Date}>('UPDATE bridle.orders SET status=$1,revision=revision+1,cause=$2 WHERE environment=$3 AND id=$4 AND revision=$5 RETURNING updated_at',[status,cause,environment,c.id,c.revision]);if(!r.rows[0])throw new FundingError('FUNDING_CONFLICT');c.status=status;c.revision++;c.updated_at=r.rows[0].updated_at;}
 async function outbox(db:PoolClient,c:Context,kind:string,cause:string){await db.query('INSERT INTO bridle.funding_outbox VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(environment,order_id,kind,cause) DO NOTHING',[environment,randomUUID(),c.id,kind,cause,new Date(now())]);}
 async function review(db:PoolClient,c:Context,f:Funding,reason:FundingException,cause:string){await db.query('UPDATE bridle.buy_funding SET exception=COALESCE(exception,$1) WHERE environment=$2 AND order_id=$3',[reason,environment,c.id]);f.exception??=reason;if(c.status!=='completed'&&c.status!=='failed'&&c.status!=='under_review')await transition(db,c,'under_review',cause);await db.query("UPDATE bridle.delivery_jobs SET state=CASE WHEN state IN ('completed','failed') THEN state ELSE 'review' END,claim_token=NULL,lease_until=NULL WHERE environment=$1 AND order_id=$2",[environment,c.id]);await outbox(db,c,'review_required',cause);}
 async function expire(db:PoolClient,c:Context,f?:Funding){if(f&&!f.exception&&c.status==='awaiting_fiat'&&Date.parse(f.instructions.expiresAt)<=now())await transition(db,c,'expired','fixture:instructions_expired');}
 async function summary(db:PoolClient,c:Context,f?:Funding):Promise<FundingSummary>{
  await expire(db,c,f);const j=await jobFor(db,c.id);
  const state:FundingSummary['state']=f?.exception?(f.exception==='delivery_failed'?'failed':'under_review'):c.status==='completed'&&f?.receipt&&j?.state==='completed'?'completed':c.status==='expired'?'expired':c.status==='under_review'?'under_review':j?.state==='unknown'||j?.state==='dispatching'?'checking_delivery':j?.state==='submitted'?'sending':c.status==='fiat_confirmed'?'funded':c.status==='crypto_delivery'?'sending':f?.reported_at?'waiting':'instructions';
  return {mode:'mock',order:{id:c.id,side:'buy',status:c.status,revision:c.revision,updatedAt:c.updated_at.toISOString()},state,instructions:f?.instructions??null,reportedAt:f?.reported_at?.toISOString()??null,exception:f?.exception??null,asset:c.pair.asset,network:c.pair.network,address:c.address,tag:c.destination_tag,output:c.net_proceeds,withdrawalReference:j?.provider_reference??null,receipt:f?.receipt??null,serverTime:new Date(now()).toISOString()};
 }
 async function status(owner:string,id:string){ready();return transaction(pool,async db=>{const c=await context(db,id,owner);return summary(db,c,await record(db,id));});}
 async function issue(owner:string,id:string){return ready().withTradeEligibility(owner,'funding',async db=>{
  const c=await context(db,id,owner),old=await record(db,id);if(old)return summary(db,c,old);if(c.status!=='awaiting_fiat')throw new FundingError('FUNDING_CONFLICT');
  let instructions;try{instructions=await adapter.instructions(c.id,c.principal,now());}catch{throw new FundingError('FUNDING_UNAVAILABLE');}
  if(instructions.id!==id||instructions.mode!=='mock'||!instructions.accountNumber.startsWith('TEST-ONLY-')||!sameMoney(instructions.expected,c.principal)||!instructions.paymentReference||Date.parse(instructions.expiresAt)<=now())throw new FundingError('FUNDING_UNAVAILABLE');
  await db.query("INSERT INTO bridle.buy_funding(environment,order_id,mode,instructions) VALUES($1,$2,'mock',$3)",[environment,id,instructions]);return summary(db,c,await record(db,id));
 });}
 async function report(owner:string,id:string){ready();return transaction(pool,async db=>{const c=await context(db,id,owner),f=await record(db,id);if(!f)throw new FundingError('FUNDING_CONFLICT');await expire(db,c,f);if(c.status==='expired')throw new FundingError('FUNDING_EXPIRED');if(c.status==='awaiting_fiat'&&!f.exception){await db.query('UPDATE bridle.buy_funding SET reported_at=COALESCE(reported_at,$1) WHERE environment=$2 AND order_id=$3',[new Date(now()),environment,id]);}return summary(db,c,await record(db,id));});}
 async function receipt(owner:string,id:string){const s=await status(owner,id);if(s.state!=='completed'||!s.receipt)throw new FundingError('FUNDING_CONFLICT');return s.receipt;}
 async function enqueue(event:FundingEvent,source:'webhook'|'reconciliation'){
  const hash=fingerprint(event);const row=await pool.query<{payload_hash:string}>('INSERT INTO bridle.funding_inbox(environment,event_id,payload_hash,payload,source,retry_at,received_at) VALUES($1,$2,$3,$4,$5,$6,$6) ON CONFLICT(environment,event_id) DO UPDATE SET payload_hash=bridle.funding_inbox.payload_hash RETURNING payload_hash',[environment,event.eventId,hash,event,source,new Date(now())]);
  if(row.rows[0]!.payload_hash!==hash)throw new FundingError('FUNDING_EVENT_CONFLICT');return {accepted:true};
 }
 async function callback(body:string,headers:Record<string,string|undefined>){ready();const e=await adapter.verify(body,headers);if(!e||Date.parse(e.occurredAt)>now()+30000)throw new FundingError('FUNDING_INVALID_EVENT');return enqueue(e,'webhook');}
 async function posting(db:PoolClient,c:Context,kind:'collection'|'delivery',amount:Money){
  const id=randomUUID();await db.query(`INSERT INTO bridle.journal_entries(environment,id,order_id,correlation_id,kind,postings) VALUES($1,$2,$3,$4,'settlement',$5)`,[environment,id,c.id,c.correlation_id,JSON.stringify([{accountId:'fixture:'+kind+':source',direction:'debit',amount},{accountId:'fixture:'+kind+':destination',direction:'credit',amount}])]);return id;
 }
 async function processEvent(db:PoolClient,e:FundingEvent):Promise<'processed'|'ignored'|'deferred'|'review'>{
  let c;try{c=await context(db,e.orderId);}catch(error){if(error instanceof FundingError)return 'ignored';throw error;}
  const f=await record(db,c.id);if(!f)return 'deferred';const cause='fixture:event:'+e.eventId;
  if(f.instructions.id!==e.instructionId){await review(db,c,f,'wrong_reference',cause);return 'review';}
  if(e.kind==='collection_pending')return 'ignored';
  if(e.kind==='collection_reversed'){if(!e.final)return 'ignored';await review(db,c,f,'reversal',cause);return 'review';}
  if(e.kind==='collection_confirmed'){
   if(!e.final)return 'ignored';
   const reason:FundingException|undefined=e.paymentReference!==f.instructions.paymentReference?'wrong_reference':e.amount.unit.id!==c.principal.unit.id||e.amount.unit.scale!==c.principal.unit.scale?'wrong_currency':BigInt(e.amount.minorUnits)<BigInt(c.principal.minorUnits)?'underpayment':BigInt(e.amount.minorUnits)>BigInt(c.principal.minorUnits)?'overpayment':undefined;
   if(reason){await review(db,c,f,reason,cause);return 'review';}
   if(f.collection_reference===e.providerReference)return 'ignored';
   if(f.collection_reference||(await db.query('SELECT order_id FROM bridle.buy_funding WHERE environment=$1 AND collection_reference=$2',[environment,e.providerReference])).rowCount){await review(db,c,f,'duplicate_transfer',cause);return 'review';}
   if(f.exception)return 'review';
   if(c.status!=='awaiting_fiat'||Date.parse(e.occurredAt)>Date.parse(f.instructions.expiresAt)||Date.parse(e.occurredAt)<Date.parse(f.instructions.issuedAt)||Date.parse(f.instructions.expiresAt)<=now()){await review(db,c,f,'late_payment',cause);return 'review';}
   const entry=await posting(db,c,'collection',c.principal);await db.query('UPDATE bridle.buy_funding SET collection_reference=$1,collection_entry_id=$2 WHERE environment=$3 AND order_id=$4',[e.providerReference,entry,environment,c.id]);await transition(db,c,'fiat_confirmed',cause);
   const id=randomUUID(),command:DeliveryCommand={id,orderId:c.id,instructionId:f.instructions.id,asset:c.pair.asset,network:c.pair.network,address:c.address,tag:c.destination_tag,amount:c.net_proceeds,fee:c.fees[0]!};
   await db.query('INSERT INTO bridle.delivery_jobs(environment,id,order_id,command,command_hash) VALUES($1,$2,$3,$4,$5)',[environment,id,c.id,command,fingerprint(command)]);await outbox(db,c,'funds_confirmed',cause);return 'processed';
  }
  const job=await jobFor(db,c.id);if(!job||!job.provider_reference)return 'deferred';
  if(e.commandId!==job.id||e.providerReference!==job.provider_reference||!sameMoney(e.amount,job.command.amount)||e.network!==job.command.network||e.address!==job.command.address||e.tag!==job.command.tag){await review(db,c,f,'delivery_mismatch',cause);return 'review';}
  if(job.state==='completed')return 'ignored';if(f.exception)return 'review';
  if(e.kind==='delivery_failed'){if(!e.final)return 'deferred';await db.query("UPDATE bridle.delivery_jobs SET state='failed' WHERE environment=$1 AND id=$2",[environment,job.id]);await review(db,c,f,'delivery_failed',cause);return 'review';}
  if(!e.final||!e.transactionId?.startsWith('TEST-TX:')||Date.parse(e.occurredAt)<Date.parse(f.instructions.issuedAt))return 'deferred';
  if(c.status!=='crypto_delivery')return 'deferred';
  const entry=await posting(db,c,'delivery',c.net_proceeds);const receipt:FundingReceipt={mode:'mock',orderId:c.id,paid:c.principal,delivered:c.net_proceeds,asset:c.pair.asset,network:c.pair.network,address:c.address,tag:c.destination_tag,paymentReference:f.instructions.paymentReference,collectionReference:f.collection_reference!,withdrawalReference:job.provider_reference,transactionId:e.transactionId,completedAt:e.occurredAt};
  await db.query('UPDATE bridle.buy_funding SET delivery_entry_id=$1,receipt=$2 WHERE environment=$3 AND order_id=$4',[entry,receipt,environment,c.id]);await db.query("UPDATE bridle.delivery_jobs SET state='completed',claim_token=NULL,lease_until=NULL WHERE environment=$1 AND id=$2",[environment,job.id]);await transition(db,c,'completed',cause);await outbox(db,c,'crypto_delivered',cause);return 'processed';
 }
 async function processInbox(limit=20){ready();let processed=0;
  for(let i=0;i<Math.min(limit,100);i++){
   const found=await transaction(pool,async db=>{const r=(await db.query<{event_id:string;payload:FundingEvent;attempts:number}>("SELECT * FROM bridle.funding_inbox WHERE environment=$1 AND status IN ('pending','deferred') AND retry_at<=$2 ORDER BY received_at,event_id FOR UPDATE SKIP LOCKED LIMIT 1",[environment,new Date(now())])).rows[0];if(!r)return false;
    let result=await processEvent(db,r.payload);if(result==='deferred'&&r.attempts>=9){result='review';let c;try{c=await context(db,r.payload.orderId);}catch{/* Unknown order stays in the inbox review queue. */}if(c){const f=await record(db,c.id);if(f)await review(db,c,f,'unknown_delivery','fixture:deferred:'+r.event_id);}}
    await db.query('UPDATE bridle.funding_inbox SET status=$1,attempts=attempts+1,retry_at=$2 WHERE environment=$3 AND event_id=$4',[result,new Date(now()+1000),environment,r.event_id]);return true;
   });if(!found)break;processed++;
  }return processed;
 }
 async function claim(){return transaction(pool,async db=>{const row=(await db.query<Job>("SELECT * FROM bridle.delivery_jobs WHERE environment=$1 AND (state IN ('ready','unknown') OR (state='dispatching' AND lease_until<=$2)) AND (lease_until IS NULL OR lease_until<=$2) ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1",[environment,new Date(now())])).rows[0];if(!row)return null;const token=randomUUID();await db.query("UPDATE bridle.delivery_jobs SET state='dispatching',claim_token=$1,lease_until=$2 WHERE environment=$3 AND id=$4",[token,new Date(now()+30000),environment,row.id]);return {...row,claim_token:token};});}
 async function finishClaim(j:Job,state:Job['state'],reference?:string){await pool.query('UPDATE bridle.delivery_jobs SET state=$1,provider_reference=COALESCE(provider_reference,$2),lease_until=$3,claim_token=NULL WHERE environment=$4 AND id=$5 AND claim_token=$6',[state,reference??null,state==='unknown'?new Date(now()+1000):null,environment,j.id,j.claim_token]);}
 async function jobReview(j:Job,reason:FundingException){await transaction(pool,async db=>{const c=await context(db,j.order_id),f=await record(db,c.id),current=await jobFor(db,c.id);if(f&&current?.claim_token===j.claim_token)await review(db,c,f,reason,'fixture:job:'+j.id);});}
 async function runJob(){ready();const j=await claim();if(!j)return false;
  if(j.state!=='ready'){
   let outcome;try{outcome=await adapter.lookup(j.id);}catch{outcome={kind:'unknown' as const};}
   await pool.query('UPDATE bridle.delivery_jobs SET checks=checks+1 WHERE environment=$1 AND id=$2 AND claim_token=$3',[environment,j.id,j.claim_token]);
   if(outcome.kind==='submitted'&&outcome.providerReference){await finishClaim(j,'submitted',outcome.providerReference);if(outcome.event){const e=parseFundingEvent(outcome.event);if(e)await enqueue(e,'reconciliation');}return true;}
   if(j.checks>=2){await jobReview(j,'unknown_delivery');return true;}
   if(outcome.kind==='unknown'){await finishClaim(j,'unknown');return true;}
   // An authenticated, definite absence permits retry with the same immutable key.
  }
  let command:DeliveryCommand|undefined;
  try{
   const owner=(await pool.query<{user_id:string}>('SELECT user_id FROM bridle.orders WHERE environment=$1 AND id=$2',[environment,j.order_id])).rows[0]!.user_id;
   command=await ready().withTradeEligibility(owner,'funding',async db=>{const c=await context(db,j.order_id,owner),f=await record(db,c.id),current=await jobFor(db,c.id);if(!f||!f.collection_reference||f.exception||current?.claim_token!==j.claim_token||!['fiat_confirmed','crypto_delivery'].includes(c.status))return undefined;
    if(fingerprint(j.command)!==j.command_hash||j.command.orderId!==c.id||j.command.instructionId!==f.instructions.id||!sameMoney(j.command.amount,c.net_proceeds)||!sameMoney(j.command.fee,c.fees[0]!)||j.command.address!==c.address||j.command.tag!==c.destination_tag||j.command.network!==c.pair.network||!(await mockBuy.validateDestination(c.pair,c.address,c.destination_tag))){await review(db,c,f,'invalid_destination','fixture:job:'+j.id);return undefined;}
    if(j.attempts>=3){await review(db,c,f,'unknown_delivery','fixture:job:'+j.id);return undefined;}await db.query('UPDATE bridle.delivery_jobs SET attempts=attempts+1 WHERE environment=$1 AND id=$2',[environment,j.id]);await transition(db,c,'crypto_delivery','fixture:dispatch:'+j.id);return j.command;
   });
  }catch{await jobReview(j,'eligibility_changed');return true;}
  if(!command){await finishClaim(j,'review');return true;}
  try{const result=await adapter.send(command);if(result.kind==='fee_changed')await jobReview(j,'fee_changed');else await finishClaim(j,'submitted',result.providerReference);}catch{await finishClaim(j,'unknown');}return true;
 }
 async function reconcile(){ready();const records=await pool.query<{order_id:string;instructions:FundingInstructions}>("SELECT f.* FROM bridle.buy_funding f JOIN bridle.orders o ON (f.environment,f.order_id)=(o.environment,o.id) WHERE f.environment=$1 AND f.exception IS NULL AND o.status NOT IN ('completed','failed') ORDER BY f.reconciled_at NULLS FIRST,f.order_id LIMIT 20",[environment]);for(const f of records.rows){try{const e=await adapter.collection(f.instructions.id);const parsed=e&&parseFundingEvent(e);if(parsed)await enqueue(parsed,'reconciliation');}catch{/* Authenticated lookup failure never creates evidence or a retry send. */}finally{await pool.query('UPDATE bridle.buy_funding SET reconciled_at=$1 WHERE environment=$2 AND order_id=$3',[new Date(now()),environment,f.order_id]);}}
  const jobs=await pool.query<Job>("SELECT * FROM bridle.delivery_jobs WHERE environment=$1 AND state='submitted' ORDER BY reconciled_at NULLS FIRST,id LIMIT 20",[environment]);for(const j of jobs.rows){try{const r=await adapter.lookup(j.id);const e=r.event&&parseFundingEvent(r.event);if(r.kind==='submitted'&&r.providerReference===j.provider_reference&&e)await enqueue(e,'reconciliation');}catch{/* Keep the last server state. */}finally{await pool.query('UPDATE bridle.delivery_jobs SET reconciled_at=$1 WHERE environment=$2 AND id=$3',[new Date(now()),environment,j.id]);}}
 }
 let ticking=false;
 async function tick(){if(ticking)return;ticking=true;try{await reconcile();await processInbox();for(let i=0;i<5;i++)if(!await runJob())break;await processInbox();}finally{ticking=false;}}
 return {status,issue,report,receipt,callback,processInbox,runJob,reconcile,tick};
}
export type FundingService=ReturnType<typeof createFunding>;
