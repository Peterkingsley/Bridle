import { randomUUID } from 'node:crypto';
import type { Pool,PoolClient } from 'pg';
import { approvedKycPolicy,canApplyVerificationEvent,tradeActions,verificationEligibility,verificationStartRestriction,type TradeAction,type VerificationErrorCode,type VerificationState,type VerificationSummary } from '@bridle/domain';
import { transaction,type Environment } from '../auth/shared.js';
import type { VerificationAdapter } from '../providers/kyc.js';

export class VerificationError extends Error {
  constructor(public code:VerificationErrorCode,public retryAt?:string) {super(code);}
}
type User={id:string;kyc_status:VerificationState;active_kyc_session_id:string|null};
type Session={id:string;user_id:string;state:VerificationState;expires_at:Date;updated_at:Date;last_sequence:number;mode:'mock';closed_at:Date|null;submitted_at:Date|null};

export function createVerification(pool:Pool,options:{environment:Environment;adapter:VerificationAdapter;testTradePolicy?:boolean;now?:()=>number}) {
  const {environment,adapter}=options,now=options.now??Date.now;
  async function account(db:PoolClient,userId:string){
    const user=(await db.query<User>('SELECT id,kyc_status,active_kyc_session_id FROM bridle.auth_users WHERE environment=$1 AND id=$2 FOR UPDATE',[environment,userId])).rows[0];
    if(!user)throw new VerificationError('NOT_FOUND');return user;
  }
  async function active(db:PoolClient,user:User){
    if(!user.active_kyc_session_id)return undefined;
    const session=(await db.query<Session>('SELECT * FROM bridle.kyc_sessions WHERE environment=$1 AND id=$2 AND user_id=$3 FOR UPDATE',
      [environment,user.active_kyc_session_id,user.id])).rows[0];
    if(session?.state==='started'&&!session.closed_at&&session.expires_at.getTime()<=now()){
      await db.query('UPDATE bridle.kyc_sessions SET state=\'needs_action\',closed_at=$1,updated_at=$1 WHERE environment=$2 AND id=$3',[new Date(now()),environment,session.id]);
      await db.query('UPDATE bridle.auth_users SET kyc_status=\'needs_action\' WHERE environment=$1 AND id=$2',[environment,user.id]);
      session.state='needs_action';session.closed_at=new Date(now());session.updated_at=new Date(now());user.kyc_status='needs_action';
    }
    return session;
  }
  async function restriction(db:PoolClient,userId:string){
    const attempts=(await db.query<{issued_at:Date;submitted_at:Date|null}>(
      'SELECT issued_at,submitted_at FROM bridle.kyc_sessions WHERE environment=$1 AND user_id=$2 AND (issued_at>$3 OR submitted_at>$4)',
      [environment,userId,new Date(now()-approvedKycPolicy.sessionWindowMs),new Date(now()-approvedKycPolicy.submissionWindowMs)])).rows;
    return verificationStartRestriction(attempts.map(a=>({issuedAt:a.issued_at.getTime(),submittedAt:a.submitted_at?.getTime()})),now());
  }
  async function summary(db:PoolClient,user:User,session?:Session):Promise<VerificationSummary> {
    const available=adapter.mode==='mock';
    const state=!available&&['unverified','unavailable'].includes(user.kyc_status)?'unavailable':user.kyc_status;
    const proof=session?.state==='verified'&&session.mode==='mock';
    const startRestriction=available&&['unverified','unavailable','needs_action'].includes(state)?await restriction(db,user.id):undefined;
    return {state,provider:'smile_id',mode:adapter.mode,available,startRestriction,
      canStart:available&&!startRestriction&&['unverified','unavailable','needs_action'].includes(state),
      session:session?{id:session.id,state:session.state,expiresAt:session.expires_at.toISOString(),updatedAt:session.updated_at.toISOString()}:undefined,
      eligibility:verificationEligibility(state,adapter.mode,!!options.testTradePolicy&&!!proof)};
  }
  async function statusIn(db:PoolClient,userId:string){const user=await account(db,userId);return summary(db,user,await active(db,user));}
  const status=(userId:string)=>transaction(pool,db=>statusIn(db,userId));
  async function start(userId:string){
    if(adapter.mode==='unavailable')throw new VerificationError('PROVIDER_UNAVAILABLE');
    return transaction(pool,async db=>{
      const user=await account(db,userId),previous=await active(db,user);
      if(previous?.state==='started'&&!previous.closed_at)return summary(db,user,previous);
      if(['pending','verified','rejected'].includes(user.kyc_status))throw new VerificationError('CONFLICT');
      const blocked=await restriction(db,userId);if(blocked)throw new VerificationError('ATTEMPT_LIMIT',blocked.retryAt);
      const id=randomUUID();
      // Only the deterministic fixture adapter is issuable here. A real Smile ID adapter
      // needs its approved product, durable issuance/recovery and a separate migration.
      const issued=await adapter.issueSession({id,userId,now:now()});
      await db.query(`INSERT INTO bridle.kyc_sessions(environment,id,user_id,provider,mode,provider_reference,state,expires_at,updated_at,issued_at)
        VALUES($1,$2,$3,'smile_id','mock',$4,'started',$5,$6,$6)`,[environment,id,userId,issued.providerReference,issued.expiresAt,new Date(now())]);
      await db.query('UPDATE bridle.auth_users SET active_kyc_session_id=$1,kyc_status=\'started\' WHERE environment=$2 AND id=$3',[id,environment,userId]);
      return statusIn(db,userId);
    });
  }
  async function ownedAction(userId:string,id:string,action:'resume'|'submit'|'cancel'){
    return transaction(pool,async db=>{
      const user=await account(db,userId);
      const owned=(await db.query('SELECT id FROM bridle.kyc_sessions WHERE environment=$1 AND id=$2 AND user_id=$3',[environment,id,userId])).rowCount;
      if(!owned)throw new VerificationError('NOT_FOUND');
      const session=await active(db,user);
      if(!session||session.id!==id)throw new VerificationError('CONFLICT');
      if(action==='resume')return summary(db,user,session);
      if(adapter.mode!=='mock')throw new VerificationError('PROVIDER_UNAVAILABLE');
      if(action==='submit'&&session.submitted_at)return summary(db,user,session);
      if(session.state!=='started'||session.closed_at)throw new VerificationError('CONFLICT');
      const state=action==='submit'?'pending':'unverified';
      await db.query('UPDATE bridle.kyc_sessions SET state=$1,updated_at=$2,closed_at=$3,submitted_at=CASE WHEN $6 THEN COALESCE(submitted_at,$2) ELSE submitted_at END WHERE environment=$4 AND id=$5',
        [state,new Date(now()),action==='cancel'?new Date(now()):null,environment,id,action==='submit']);
      await db.query('UPDATE bridle.auth_users SET kyc_status=$1,active_kyc_session_id=$2 WHERE environment=$3 AND id=$4',
        [state,action==='cancel'?null:id,environment,userId]);
      return statusIn(db,userId);
    });
  }
  async function callback(body:string,headers:Record<string,string|undefined>){
    const event=await adapter.verifyCallback(body,headers);
    if(!event)throw new VerificationError('INVALID_CALLBACK');
    return transaction(pool,async db=>{
      const found=(await db.query<{user_id:string}>('SELECT user_id FROM bridle.kyc_sessions WHERE environment=$1 AND id=$2',[environment,event.sessionId])).rows[0];
      if(!found)return {accepted:true,applied:false};
      const user=await account(db,found.user_id),session=await active(db,user);
      const apply=!!session&&session.id===event.sessionId&&!session.closed_at&&event.sequence>session.last_sequence&&canApplyVerificationEvent(session.state,event.state);
      const inserted=await db.query(`INSERT INTO bridle.kyc_events(environment,event_id,session_id,sequence,state,applied,received_at)
        VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(environment,event_id) DO NOTHING RETURNING event_id`,
        [environment,event.eventId,event.sessionId,event.sequence,event.state,apply,new Date(now())]);
      if(!inserted.rowCount||!apply)return {accepted:true,applied:false};
      const closed=event.state==='pending'?null:new Date(now());
      await db.query('UPDATE bridle.kyc_sessions SET state=$1,last_sequence=$2,updated_at=$3,closed_at=$4,submitted_at=COALESCE(submitted_at,$3) WHERE environment=$5 AND id=$6',
        [event.state,event.sequence,new Date(now()),closed,environment,event.sessionId]);
      await db.query('UPDATE bridle.auth_users SET kyc_status=$1 WHERE environment=$2 AND id=$3',[event.state,environment,user.id]);
      return {accepted:true,applied:true};
    });
  }
  async function withTradeEligibility<T>(userId:string,action:TradeAction,work:(db:PoolClient)=>Promise<T>):Promise<T>{
    if(!tradeActions.includes(action))throw new VerificationError('CONFLICT');
    return transaction(pool,async db=>{
      const current=await statusIn(db,userId);
      if(!current.eligibility.allowed)throw new VerificationError(current.state==='verified'?'POLICY_PENDING':'KYC_REQUIRED');
      // Future quote acceptance, funding/deposit creation and payout writes must
      // run in this transaction while the fresh account/session rows stay locked.
      return work(db);
    });
  }
  return {status,start,ownedAction,callback,withTradeEligibility,eligibilityInTransaction:async(db:PoolClient,userId:string)=>(await statusIn(db,userId)).eligibility};
}
export type VerificationService=ReturnType<typeof createVerification>;
