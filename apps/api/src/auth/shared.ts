import { createHash,createHmac,randomBytes,randomUUID } from 'node:crypto';
import type { Pool,PoolClient } from 'pg';
import type { AuthErrorCode } from '@bridle/domain';

export type Environment='mock'|'sandbox';
export type Result<T>={ok:true;value:T}|{ok:false;code:AuthErrorCode;retryAfter?:number};
export const fail=(code:AuthErrorCode,retryAfter?:number):Result<never>=>({ok:false,code,retryAfter});
export const tokenHash=(value:string)=>createHash('sha256').update(value).digest('hex');
export const opaqueToken=()=>randomBytes(32).toString('hex');
export async function transaction<T>(pool:Pool,work:(db:PoolClient)=>Promise<T>) {
  const db=await pool.connect();
  try {await db.query('BEGIN');const result=await work(db);await db.query('COMMIT');return result;}
  catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}
export async function rateLimit(pool:Pool,environment:Environment,pepper:string,scope:string,value:string,limit:number,now:number) {
  const bucket=createHmac('sha256',pepper).update(scope+':'+value).digest('hex');
  const result=await pool.query(`INSERT INTO bridle.auth_rate_limits VALUES($1,$2,$3,1)
    ON CONFLICT(environment,bucket,window_start) DO UPDATE SET attempts=bridle.auth_rate_limits.attempts+1
    WHERE bridle.auth_rate_limits.attempts<$4 RETURNING attempts`,[environment,bucket,Math.floor(now/3600000),limit]);
  return !!result.rowCount;
}
export const accessLifetime=15*60*1000;
export const refreshLifetime=7*24*60*60*1000;
export async function issueSession(db:PoolClient,environment:Environment,userId:string,now:number,deviceLabel='Bridle app') {
  const sessionToken=opaqueToken(),refreshToken=opaqueToken(),id=randomUUID();
  const end=new Date(now+refreshLifetime);
  await db.query(`INSERT INTO bridle.auth_sessions
    (environment,id,token_hash,user_id,expires_at,refresh_expires_at,created_at,last_seen_at,device_label)
    VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8)`,
  [environment,id,tokenHash(sessionToken),userId,new Date(now+accessLifetime),end,new Date(now),deviceLabel.slice(0,80)]);
  await db.query('INSERT INTO bridle.auth_refresh_tokens(environment,token_hash,session_id,expires_at) VALUES($1,$2,$3,$4)',
    [environment,tokenHash(refreshToken),id,end]);
  return {sessionToken,refreshToken};
}
