import { hash,verify,argon2id } from 'argon2';
import type { Pool } from 'pg';
import type { LoginResult } from '@bridle/domain';
import { profile,type AuthChallenges,type AuthUser } from './challenges.js';
import { accessLifetime,fail,issueSession,opaqueToken,rateLimit,tokenHash,transaction,type Environment,type Result } from './shared.js';

export function createAuthentication(pool:Pool,options:{environment:Environment;pepper:string;challenges:AuthChallenges;now?:()=>number}) {
  const {environment,pepper,challenges}=options,now=options.now??Date.now;
  const dummy=hash('Bridle non-account timing fixture',{type:argon2id,memoryCost:19456,timeCost:2,parallelism:1});
  return {
    async securityUser(userId:string) {
      return (await pool.query<AuthUser>('SELECT * FROM bridle.auth_users WHERE environment=$1 AND id=$2',[environment,userId])).rows[0];
    },
    async changePassword(userId:string,currentPassword:string,nextPassword:string) {
      return transaction(pool,async db=>{
        const user=(await db.query<AuthUser>('SELECT * FROM bridle.auth_users WHERE environment=$1 AND id=$2 FOR UPDATE',[environment,userId])).rows[0];
        if(!user?.password_hash)return fail('PASSWORD_UNAVAILABLE');
        if(!await verify(user.password_hash,currentPassword))return fail('INVALID_CREDENTIALS');
        const passwordHash=await hash(nextPassword,{type:argon2id,memoryCost:19456,timeCost:2,parallelism:1});
        await db.query('UPDATE bridle.auth_users SET password_hash=$1,credential_version=credential_version+1 WHERE environment=$2 AND id=$3',[passwordHash,environment,userId]);
        await db.query('UPDATE bridle.auth_sessions SET revoked_at=$1 WHERE environment=$2 AND user_id=$3 AND revoked_at IS NULL',[new Date(now()),environment,userId]);
        await db.query(`UPDATE bridle.auth_challenges SET status='revoked',code_digest=NULL,grant_hash=NULL WHERE environment=$1 AND user_id=$2 AND status IN ('pending','verified')`,[environment,userId]);
        return {ok:true,value:undefined} as const;
      });
    },
    async setSecondFactor(userId:string,securityToken:string,enabled:boolean) {
      return transaction(pool,async db=>{
        const challenge=(await db.query<{user_id:string|null;status:string;expires_at:Date}>('SELECT user_id,status,expires_at FROM bridle.auth_challenges WHERE environment=$1 AND purpose=\'security_change\' AND grant_hash=$2 FOR UPDATE',[environment,tokenHash(securityToken)])).rows[0];
        if(!challenge||challenge.user_id!==userId||challenge.status!=='verified'||challenge.expires_at.getTime()<=now())return fail('CHALLENGE_CLOSED');
        await db.query('UPDATE bridle.auth_users SET second_factor_enabled=$1 WHERE environment=$2 AND id=$3',[enabled,environment,userId]);
        await db.query('UPDATE bridle.auth_challenges SET status=\'used\',grant_hash=NULL WHERE environment=$1 AND purpose=\'security_change\' AND grant_hash=$2',[environment,tokenHash(securityToken)]);
        return {ok:true,value:undefined} as const;
      });
    },
    async login(email:string,password:string,ip:string,deviceLabel?:string):Promise<Result<LoginResult>> {
      const address=email.trim().toLowerCase();
      if(!await rateLimit(pool,environment,pepper,'login:ip',ip,30,now())||
        !await rateLimit(pool,environment,pepper,'login:email',address,10,now()))return fail('RATE_LIMITED',3600);
      const dummyHash=await dummy;
      const result=await transaction(pool,async db=>{
        const user=(await db.query<AuthUser>('SELECT * FROM bridle.auth_users WHERE environment=$1 AND email=$2 FOR UPDATE',[environment,address])).rows[0];
        const correct=await verify(user?.password_hash??dummyHash,password);
        if(!user?.password_hash||!correct)return fail('INVALID_CREDENTIALS');
        if(user.second_factor_enabled)return {ok:true,value:{kind:'second_factor',secondFactor:user}} as const;
        return {ok:true,value:{kind:'authenticated',account:{...profile(user),...await issueSession(db,environment,user.id,now(),deviceLabel)}}} as const;
      });
      if(!result.ok)return result;
      if(result.value.kind==='authenticated')return {ok:true,value:{kind:'authenticated',account:result.value.account}};
      const pending=await challenges.start('login_second_factor',address,result.value.secondFactor,ip);
      return pending.ok?{ok:true,value:{kind:'email_code',pending:pending.value}}:pending;
    },
    async requestReset(email:string,ip:string) {
      const address=email.trim().toLowerCase();
      const user=(await pool.query<AuthUser>('SELECT * FROM bridle.auth_users WHERE environment=$1 AND email=$2',[environment,address])).rows[0];
      return challenges.start('password_reset',address,user?.password_hash?user:undefined,ip);
    },
    async refresh(refreshToken:string):Promise<Result<{sessionToken:string;refreshToken:string}>> {
      return transaction(pool,async db=>{
        const row=(await db.query<{session_id:string;used_at:Date|null;revoked_at:Date|null;expires_at:Date;refresh_expires_at:Date}>(
          `SELECT t.session_id,t.used_at,t.expires_at,s.revoked_at,s.refresh_expires_at
           FROM bridle.auth_refresh_tokens t JOIN bridle.auth_sessions s ON(s.environment=t.environment AND s.id=t.session_id)
           WHERE t.environment=$1 AND t.token_hash=$2 FOR UPDATE OF s,t`,[environment,tokenHash(refreshToken)])).rows[0];
        if(!row)return fail('AUTHENTICATION_REQUIRED');
        if(row.revoked_at||row.used_at||row.expires_at.getTime()<=now()||row.refresh_expires_at.getTime()<=now()) {
          await db.query('UPDATE bridle.auth_sessions SET revoked_at=coalesce(revoked_at,$1) WHERE environment=$2 AND id=$3',[new Date(now()),environment,row.session_id]);
          return fail('AUTHENTICATION_REQUIRED');
        }
        const sessionToken=opaqueToken(),replacement=opaqueToken();
        await db.query('UPDATE bridle.auth_refresh_tokens SET used_at=$1 WHERE environment=$2 AND token_hash=$3',[new Date(now()),environment,tokenHash(refreshToken)]);
        await db.query('INSERT INTO bridle.auth_refresh_tokens(environment,token_hash,session_id,expires_at) VALUES($1,$2,$3,$4)',
          [environment,tokenHash(replacement),row.session_id,row.refresh_expires_at]);
        await db.query('UPDATE bridle.auth_sessions SET token_hash=$1,expires_at=$2,last_seen_at=$3 WHERE environment=$4 AND id=$5',
          [tokenHash(sessionToken),new Date(Math.min(now()+accessLifetime,row.refresh_expires_at.getTime())),new Date(now()),environment,row.session_id]);
        return {ok:true,value:{sessionToken,refreshToken:replacement}};
      });
    },
    async logout(accessToken?:string,refreshToken?:string) {
      await pool.query(`UPDATE bridle.auth_sessions SET revoked_at=$1 WHERE environment=$2 AND
        (token_hash=$3 OR id IN (SELECT session_id FROM bridle.auth_refresh_tokens WHERE environment=$2 AND token_hash=$4))`,
      [new Date(now()),environment,tokenHash(accessToken??''),tokenHash(refreshToken??'')]);
    },
    async devices(userId:string,currentSessionId:string) {
      return (await pool.query(`SELECT id::text,device_label AS "label",created_at AS "createdAt",last_seen_at AS "lastSeenAt",id=$3 AS current
        FROM bridle.auth_sessions WHERE environment=$1 AND user_id=$2 AND revoked_at IS NULL AND refresh_expires_at>$4 ORDER BY created_at DESC`,
      [environment,userId,currentSessionId,new Date(now())])).rows;
    },
    async revoke(userId:string,sessionId:string) {
      const result=await pool.query('UPDATE bridle.auth_sessions SET revoked_at=$1 WHERE environment=$2 AND user_id=$3 AND id=$4 RETURNING id',
        [new Date(now()),environment,userId,sessionId]);
      return !!result.rowCount;
    },
  };
}
export type Authentication=ReturnType<typeof createAuthentication>;
