import { createHmac,randomInt,timingSafeEqual } from 'node:crypto';
import { hash,argon2id } from 'argon2';
import type { Pool,PoolClient } from 'pg';
import type { AccountProfile,ChallengePurpose,EmailChallenge,PendingSignup } from '@bridle/domain';
import type { VerificationEmail } from '../providers/email.js';
import { fail,issueSession,opaqueToken,rateLimit,tokenHash,transaction,type Environment,type Result } from './shared.js';

interface ChallengeRow {
  token_hash:string;purpose:ChallengePurpose;email:string;user_id:string|null;credential_version:number;
  code_digest:string;generation:number;attempts:number;sends:number;status:string;delivery:string;
  expires_at:Date;resend_at:Date;
}
export interface AuthUser extends AccountProfile {id:string;email:string;full_name:string;password_hash:string|null;
  credential_version:number;second_factor_enabled:boolean;kyc_status:AccountProfile['kycStatus'];}
export const profile=(user:AuthUser):AccountProfile=>({userId:user.id,fullName:user.full_name,emailVerified:true,kycStatus:user.kyc_status});
export interface ChallengeOptions {
  environment:Environment;pepper:string;email:Record<Exclude<ChallengePurpose,'security_change'>,VerificationEmail>&Partial<Record<'security_change',VerificationEmail>>;now?:()=>number;code?:()=>string;
}
export function createAuthChallenges(pool:Pool,options:ChallengeOptions) {
  const {environment,pepper}=options;
  const now=options.now??Date.now;
  const generate=options.code??(()=>randomInt(0,1000000).toString().padStart(6,'0'));
  const digest=(row:Pick<ChallengeRow,'purpose'|'token_hash'|'generation'>,code:string)=>
    createHmac('sha256',pepper).update([row.purpose,environment,row.token_hash,row.generation,code].join(':')).digest('hex');
  const metadata=(row:ChallengeRow):EmailChallenge=>{
    const [local='',domain='']=row.email.split('@');
    return {emailMasked:local.slice(0,1)+'***@'+domain,expiresAt:row.expires_at.toISOString(),resendAt:row.resend_at.toISOString(),attemptsRemaining:5-row.attempts};
  };
  async function locked(db:PoolClient,purpose:ChallengePurpose,token:string) {
    return (await db.query<ChallengeRow>('SELECT * FROM bridle.auth_challenges WHERE environment=$1 AND purpose=$2 AND token_hash=$3 FOR UPDATE',
      [environment,purpose,tokenHash(token)])).rows[0];
  }
  async function deliver(row:ChallengeRow,code:string):Promise<Result<EmailChallenge>> {
    let sent=true;
    try{await (options.email[row.purpose]??options.email.login_second_factor).send({to:row.email,code,idempotencyKey:environment+'/'+row.purpose+'/'+row.token_hash+'/'+row.generation});}
    catch{sent=false;}
    await pool.query(`UPDATE bridle.auth_challenges SET delivery=$1 WHERE environment=$2 AND token_hash=$3 AND generation=$4 AND status='pending'`,
      [sent?'sent':'failed',environment,row.token_hash,row.generation]);
    return sent?{ok:true,value:metadata(row)}:fail('SERVICE_UNAVAILABLE');
  }
  return {
    async start(purpose:ChallengePurpose,email:string,user:AuthUser|undefined,ip:string):Promise<Result<PendingSignup>> {
      if(!await rateLimit(pool,environment,pepper,purpose+':ip',ip,30,now())||
        !await rateLimit(pool,environment,pepper,purpose+':email',email,10,now()))return fail('RATE_LIMITED',3600);
      const token=opaqueToken(),code=generate(),token_hash=tokenHash(token);
      const row=await transaction(pool,async db=>{
        await db.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',[environment,purpose+':'+email]);
        await db.query(`UPDATE bridle.auth_challenges SET status='revoked',code_digest=NULL,grant_hash=NULL
          WHERE environment=$1 AND purpose=$2 AND email=$3 AND status IN ('pending','verified')`,[environment,purpose,email]);
        return (await db.query<ChallengeRow>(`INSERT INTO bridle.auth_challenges
          (environment,token_hash,purpose,email,user_id,credential_version,code_digest,expires_at,resend_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [environment,token_hash,purpose,email,user?.id??null,user?.credential_version??0,digest({purpose,token_hash,generation:1},code),new Date(now()+600000),new Date(now()+60000)])).rows[0]!;
      });
      const sent=await deliver(row,code);
      return sent.ok?{ok:true,value:{...sent.value,challengeToken:token}}:sent;
    },
    async resume(purpose:ChallengePurpose,token:string):Promise<Result<EmailChallenge>> {
      const row=(await pool.query<ChallengeRow>('SELECT * FROM bridle.auth_challenges WHERE environment=$1 AND purpose=$2 AND token_hash=$3',
        [environment,purpose,tokenHash(token)])).rows[0];
      return row?.status==='pending'?{ok:true,value:metadata(row)}:fail('CHALLENGE_CLOSED');
    },
    async cancel(purpose:ChallengePurpose,token:string) {
      await pool.query(`UPDATE bridle.auth_challenges SET status='revoked',code_digest=NULL,grant_hash=NULL
        WHERE environment=$1 AND purpose=$2 AND token_hash=$3 AND status IN ('pending','verified')`,[environment,purpose,tokenHash(token)]);
    },
    async resend(purpose:ChallengePurpose,token:string,ip:string):Promise<Result<EmailChallenge>> {
      if(!await rateLimit(pool,environment,pepper,purpose+':resend',ip,30,now()))return fail('RATE_LIMITED',3600);
      const code=generate();
      const result=await transaction(pool,async db=>{
        const row=await locked(db,purpose,token);
        if(!row||row.status!=='pending')return fail('CHALLENGE_CLOSED');
        if(row.resend_at.getTime()>now())return fail('RESEND_COOLDOWN',Math.ceil((row.resend_at.getTime()-now())/1000));
        if(row.sends>=5){
          await db.query(`UPDATE bridle.auth_challenges SET status='revoked',code_digest=NULL WHERE environment=$1 AND token_hash=$2`,[environment,row.token_hash]);
          return fail('CHALLENGE_CLOSED');
        }
        const next=(await db.query<ChallengeRow>(`UPDATE bridle.auth_challenges SET code_digest=$1,generation=generation+1,attempts=0,sends=sends+1,
          delivery='pending',expires_at=$2,resend_at=$3 WHERE environment=$4 AND token_hash=$5 RETURNING *`,
        [digest({...row,generation:row.generation+1},code),new Date(now()+600000),new Date(now()+60000),environment,row.token_hash])).rows[0]!;
        return {ok:true,value:next} as const;
      });
      return result.ok?deliver(result.value,code):result;
    },
    async verify(purpose:ChallengePurpose,token:string,code:string,deviceLabel?:string):Promise<Result<
      {resetToken:string}|{securityToken:string}|{account:AccountProfile&{sessionToken:string;refreshToken:string}}>> {
      return transaction(pool,async db=>{
        const row=await locked(db,purpose,token);
        if(!row||row.status!=='pending')return fail('CHALLENGE_CLOSED');
        if(row.expires_at.getTime()<=now())return fail('EXPIRED_CODE');
        if(row.attempts>=5)return fail('TOO_MANY_ATTEMPTS');
        if(row.delivery!=='sent')return fail('SERVICE_UNAVAILABLE');
        const user=row.user_id?(await db.query<AuthUser>('SELECT * FROM bridle.auth_users WHERE environment=$1 AND id=$2 FOR UPDATE',[environment,row.user_id])).rows[0]:undefined;
        const matches=timingSafeEqual(Buffer.from(row.code_digest,'hex'),Buffer.from(digest(row,code),'hex'));
        if(!matches||!user||user.email!==row.email||user.credential_version!==row.credential_version||(purpose==='password_reset'&&!user.password_hash)) {
          await db.query('UPDATE bridle.auth_challenges SET attempts=attempts+1 WHERE environment=$1 AND token_hash=$2',[environment,row.token_hash]);
          return fail(row.attempts===4?'TOO_MANY_ATTEMPTS':'INVALID_CODE');
        }
        if(purpose==='password_reset'||purpose==='security_change') {
          const grantToken=opaqueToken();
          await db.query(`UPDATE bridle.auth_challenges SET status='verified',code_digest=NULL,grant_hash=$1,expires_at=$2 WHERE environment=$3 AND token_hash=$4`,
            [tokenHash(grantToken),new Date(now()+600000),environment,row.token_hash]);
          return {ok:true,value:purpose==='password_reset'?{resetToken:grantToken}:{securityToken:grantToken}};
        }
        const credentials=await issueSession(db,environment,user.id,now(),deviceLabel);
        await db.query(`UPDATE bridle.auth_challenges SET status='used',code_digest=NULL WHERE environment=$1 AND token_hash=$2`,[environment,row.token_hash]);
        return {ok:true,value:{account:{...profile(user),...credentials}}};
      });
    },
    async reset(resetToken:string,password:string):Promise<Result<void>> {
      return transaction(pool,async db=>{
        const row=(await db.query<ChallengeRow>(`SELECT * FROM bridle.auth_challenges WHERE environment=$1 AND purpose='password_reset' AND grant_hash=$2 FOR UPDATE`,
          [environment,tokenHash(resetToken)])).rows[0];
        if(!row||row.status!=='verified'||row.expires_at.getTime()<=now()||!row.user_id)return fail('CHALLENGE_CLOSED');
        const user=(await db.query<AuthUser>('SELECT * FROM bridle.auth_users WHERE environment=$1 AND id=$2 FOR UPDATE',[environment,row.user_id])).rows[0];
        if(!user?.password_hash||user.email!==row.email||user.credential_version!==row.credential_version)return fail('CHALLENGE_CLOSED');
        const passwordHash=await hash(password,{type:argon2id,memoryCost:19456,timeCost:2,parallelism:1});
        await db.query('UPDATE bridle.auth_users SET password_hash=$1,credential_version=credential_version+1 WHERE environment=$2 AND id=$3',[passwordHash,environment,user.id]);
        await db.query('UPDATE bridle.auth_sessions SET revoked_at=$1 WHERE environment=$2 AND user_id=$3 AND revoked_at IS NULL',[new Date(now()),environment,user.id]);
        await db.query(`UPDATE bridle.auth_challenges SET status='revoked',code_digest=NULL,grant_hash=NULL WHERE environment=$1 AND user_id=$2 AND status IN ('pending','verified')`,[environment,user.id]);
        await db.query(`UPDATE bridle.auth_challenges SET status='used' WHERE environment=$1 AND token_hash=$2`,[environment,row.token_hash]);
        return {ok:true,value:undefined};
      });
    },
  };
}
export type AuthChallenges=ReturnType<typeof createAuthChallenges>;
