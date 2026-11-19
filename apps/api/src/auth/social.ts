import { createHash,randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { IdentityProvider,LoginResult } from '@bridle/domain';
import type { IdentityAdapter } from '../providers/identity.js';
import { profile,type AuthChallenges,type AuthUser } from './challenges.js';
import { fail,issueSession,opaqueToken,rateLimit,tokenHash,transaction,type Environment,type Result } from './shared.js';

export function createSocialAuthentication(pool:Pool,options:{environment:Environment;pepper:string;adapters:Partial<Record<IdentityProvider,IdentityAdapter>>;challenges:AuthChallenges;now?:()=>number}) {
  const {environment,pepper,adapters,challenges}=options,now=options.now??Date.now;
  return {
    providers:()=>({google:!!adapters.google,apple:!!adapters.apple}),
    async start(provider:IdentityProvider,intent:'signup'|'login',codeChallenge:string,ip:string) {
      const adapter=adapters[provider];
      if(!adapter)return fail('PROVIDER_UNAVAILABLE');
      if(!await rateLimit(pool,environment,pepper,'identity:start',ip,30,now()))return fail('RATE_LIMITED',3600);
      const challengeToken=opaqueToken(),state=opaqueToken(),nonce=opaqueToken();
      const authorization=adapter.authorization({state,nonce,codeChallenge});
      await pool.query(`INSERT INTO bridle.auth_identity_requests(environment,token_hash,provider,nonce,state,code_challenge,intent,expires_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[environment,tokenHash(challengeToken),provider,nonce,state,codeChallenge,intent,new Date(now()+600000)]);
      return {ok:true,value:{challengeToken,state,nonce,...authorization}} as const;
    },
    async cancel(handle:string) {
      await pool.query('UPDATE bridle.auth_identity_requests SET consumed_at=$1 WHERE environment=$2 AND token_hash=$3 AND consumed_at IS NULL',
        [new Date(now()),environment,tokenHash(handle)]);
    },
    async complete(input:{provider:IdentityProvider;challengeToken:string;state:string;code?:string;idToken?:string;codeVerifier:string;deviceLabel?:string;fullName?:string},ip:string):Promise<Result<LoginResult>> {
      const adapter=adapters[input.provider];
      if(!adapter)return fail('PROVIDER_UNAVAILABLE');
      if(input.provider==='apple'?(!input.code&&!input.idToken):(!!input.code===!!input.idToken))return fail('INVALID_CALLBACK');
      if(!await rateLimit(pool,environment,pepper,'identity:complete',ip,30,now()))return fail('RATE_LIMITED',3600);
      const request=await transaction(pool,async db=>{
        const row=(await db.query<{nonce:string;state:string;code_challenge:string;expires_at:Date;consumed_at:Date|null}>(
          'SELECT * FROM bridle.auth_identity_requests WHERE environment=$1 AND token_hash=$2 AND provider=$3 FOR UPDATE',
          [environment,tokenHash(input.challengeToken),input.provider])).rows[0];
        const challenge=createHash('sha256').update(input.codeVerifier).digest('base64url');
        if(!row||row.consumed_at||row.expires_at.getTime()<=now()||row.state!==input.state||row.code_challenge!==challenge)return undefined;
        await db.query('UPDATE bridle.auth_identity_requests SET consumed_at=$1 WHERE environment=$2 AND token_hash=$3',[new Date(now()),environment,tokenHash(input.challengeToken)]);
        return row;
      });
      if(!request)return fail('INVALID_CALLBACK');
      let identity;
      try{identity=await adapter.exchange({code:input.code,idToken:input.idToken,nonce:request.nonce,codeVerifier:input.codeVerifier,
        fullName:input.provider==='apple'?input.fullName:undefined});}
      catch{return fail('INVALID_CALLBACK');}
      if(identity.provider!==input.provider||!identity.subject||identity.subject.length>255||identity.subject.includes('\0')||identity.emailVerified!==true||
        identity.email.length>254||identity.email.includes('\0')||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email))return fail('INVALID_CALLBACK');
      const address=identity.email.toLowerCase();
      const result=await transaction(pool,async db=>{
        await db.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',[environment,'identity:'+input.provider+':'+identity.subject]);
        await db.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',[environment,'identity:'+address]);
        let user=(await db.query<AuthUser>(`SELECT u.* FROM bridle.auth_identities i JOIN bridle.auth_users u ON(u.environment=i.environment AND u.id=i.user_id)
          WHERE i.environment=$1 AND i.provider=$2 AND i.subject=$3 FOR UPDATE OF u`,[environment,input.provider,identity.subject])).rows[0];
        let newAccount=false;
        if(!user) {
          const collision=await db.query('SELECT id FROM bridle.auth_users WHERE environment=$1 AND email=$2',[environment,address]);
          if(collision.rowCount)return fail('ACCOUNT_LINK_REQUIRED');
          newAccount=true;
          user=(await db.query<AuthUser>(`INSERT INTO bridle.auth_users(environment,id,email,full_name,password_hash,email_verified_at)
            VALUES($1,$2,$3,$4,NULL,$5) ON CONFLICT(environment,email) DO NOTHING RETURNING *`,
          [environment,randomUUID(),address,(identity.fullName?.replaceAll('\0','').trim()||'Bridle user').slice(0,100),new Date(now())])).rows[0];
          if(!user)return fail('ACCOUNT_LINK_REQUIRED');
          await db.query('INSERT INTO bridle.auth_identities(environment,provider,subject,user_id,email,private_relay) VALUES($1,$2,$3,$4,$5,$6)',
            [environment,input.provider,identity.subject,user.id,address,!!identity.privateRelay]);
        }
        if(user.second_factor_enabled)return {ok:true,value:{kind:'second_factor',secondFactor:user}} as const;
        return {ok:true,value:{kind:'authenticated',account:{...profile(user),...await issueSession(db,environment,user.id,now(),input.deviceLabel),newAccount}}} as const;
      });
      if(!result.ok)return result;
      if(result.value.kind==='authenticated')return {ok:true,value:{kind:'authenticated',account:result.value.account}};
      const pending=await challenges.start('login_second_factor',result.value.secondFactor.email,result.value.secondFactor,ip);
      return pending.ok?{ok:true,value:{kind:'email_code',pending:pending.value}}:pending;
    },
  };
}
export type SocialAuthentication=ReturnType<typeof createSocialAuthentication>;
