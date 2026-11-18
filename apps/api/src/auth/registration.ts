import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { hash, argon2id } from 'argon2';
import type { Pool, PoolClient } from 'pg';
import { signupValidation, type EmailChallenge, type PendingSignup, type RegistrationError, type SignupInput, type VerifiedSignup } from '@bridle/domain';
import type { VerificationEmail } from '../providers/email.js';

export type AuthResult<T> = { ok: true; value: T } | { ok: false; code: RegistrationError; retryAfter?: number };
const failure = (code: RegistrationError, retryAfter?: number): AuthResult<never> => ({ ok: false, code, retryAfter });
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

interface ChallengeRow {
  token_hash: string; email: string; full_name: string; password_hash: string;
  code_digest: string; generation: number; attempts: number; sends: number;
  status: 'pending' | 'revoked' | 'used'; delivery: 'pending' | 'sent' | 'failed';
  expires_at: Date; resend_at: Date;
}

export interface RegistrationOptions {
  environment: 'mock' | 'sandbox';
  pepper: string;
  email: VerificationEmail;
  now?: () => number;
  code?: () => string;
}

export function createRegistration(pool: Pool, options: RegistrationOptions) {
  const { environment, pepper, email } = options;
  const now = options.now ?? Date.now;
  const generateCode = options.code ?? (() => randomInt(0, 1_000_000).toString().padStart(6, '0'));
  const codeDigest = (tokenHash: string, generation: number, code: string) =>
    createHmac('sha256', pepper).update(['signup', environment, tokenHash, generation, code].join(':')).digest('hex');
  const projection = (row: ChallengeRow): EmailChallenge => {
    const [name = '', domain = ''] = row.email.split('@');
    return {
      emailMasked: name.slice(0, 1) + '***@' + domain,
      expiresAt: row.expires_at.toISOString(), resendAt: row.resend_at.toISOString(), attemptsRemaining: 5 - row.attempts,
    };
  };
  async function transaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      const result = await work(db);
      await db.query('COMMIT');
      return result;
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally { db.release(); }
  }
  async function rateLimit(ip: string, address?: string): Promise<boolean> {
    const window = Math.floor(now() / 3_600_000);
    return transaction(async db => {
      const keys = [['ip', ip, 30], ...(address ? [['email', address, 10]] : [])] as const;
      for (const [scope, value, limit] of keys) {
        const bucket = createHmac('sha256', pepper).update(scope + ':' + value).digest('hex');
        const result = await db.query(
          `INSERT INTO bridle.auth_rate_limits VALUES ($1,$2,$3,1)
           ON CONFLICT (environment,bucket,window_start) DO UPDATE
           SET attempts = bridle.auth_rate_limits.attempts + 1
           WHERE bridle.auth_rate_limits.attempts < $4 RETURNING attempts`,
          [environment,bucket,window,limit],
        );
        if (!result.rowCount) return false;
      }
      return true;
    });
  }
  async function lockChallenge(db: PoolClient, token: string): Promise<ChallengeRow | undefined> {
    const row = (await db.query<ChallengeRow>(
      'SELECT * FROM bridle.signup_challenges WHERE environment=$1 AND token_hash=$2 FOR UPDATE',
      [environment,digest(token)],
    )).rows[0];
    return row;
  }
  async function deliver(row: ChallengeRow, code: string): Promise<AuthResult<EmailChallenge>> {
    let sent = true;
    try {
      await email.send({ to: row.email, code, idempotencyKey: environment + '/' + row.token_hash + '/' + row.generation });
    } catch { sent = false; }
    await pool.query(
      `UPDATE bridle.signup_challenges SET delivery=$1 WHERE environment=$2 AND token_hash=$3 AND generation=$4 AND status='pending'`,
      [sent ? 'sent' : 'failed',environment,row.token_hash,row.generation],
    );
    return sent ? { ok: true, value: projection(row) } : failure('SERVICE_UNAVAILABLE');
  }
  return {
    async start(input: SignupInput, ip: string): Promise<AuthResult<PendingSignup>> {
      if (Object.keys(signupValidation(input)).length) return failure('INVALID_REQUEST');
      const address = input.email.trim().toLowerCase();
      if (!await rateLimit(ip, address)) return failure('RATE_LIMITED', 3600);
      const passwordHash = await hash(input.password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
      const token = randomBytes(32).toString('hex');
      const tokenHash = digest(token);
      const code = generateCode();
      const row = await transaction(async db => {
        await db.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))', [environment,address]);
        await db.query(
          `UPDATE bridle.signup_challenges SET status='revoked',password_hash=NULL,code_digest=NULL
           WHERE environment=$1 AND email=$2 AND status='pending'`, [environment,address],
        );
        return (await db.query<ChallengeRow>(
          `INSERT INTO bridle.signup_challenges
            (environment,token_hash,email,full_name,password_hash,code_digest,expires_at,resend_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
          [environment,tokenHash,address,input.fullName.trim(),passwordHash,codeDigest(tokenHash,1,code),new Date(now()+600000),new Date(now()+60000)],
        )).rows[0]!;
      });
      const delivery = await deliver(row, code);
      return delivery.ok ? { ok: true, value: { ...delivery.value, challengeToken: token } } : delivery;
    },
    async resume(token: string): Promise<AuthResult<EmailChallenge>> {
      const row = (await pool.query<ChallengeRow>(
        'SELECT * FROM bridle.signup_challenges WHERE environment=$1 AND token_hash=$2', [environment,digest(token)],
      )).rows[0];
      return row?.status === 'pending' ? { ok: true, value: projection(row) } : failure('CHALLENGE_CLOSED');
    },
    async cancel(token: string): Promise<void> {
      await pool.query(
        `UPDATE bridle.signup_challenges SET status='revoked',password_hash=NULL,code_digest=NULL
         WHERE environment=$1 AND token_hash=$2 AND status='pending'`, [environment,digest(token)],
      );
    },
    async resend(token: string, ip: string): Promise<AuthResult<EmailChallenge>> {
      if (!await rateLimit(ip)) return failure('RATE_LIMITED',3600);
      const code = generateCode();
      const result = await transaction(async db => {
        const row = await lockChallenge(db,token);
        if (!row || row.status !== 'pending') return failure('CHALLENGE_CLOSED');
        if (row.resend_at.getTime() > now()) return failure('RESEND_COOLDOWN',Math.ceil((row.resend_at.getTime()-now())/1000));
        if (row.sends >= 5) {
          await db.query(
            `UPDATE bridle.signup_challenges SET status='revoked',password_hash=NULL,code_digest=NULL WHERE environment=$1 AND token_hash=$2`,
            [environment,row.token_hash],
          );
          return failure('CHALLENGE_CLOSED');
        }
        const updated = (await db.query<ChallengeRow>(
          `UPDATE bridle.signup_challenges SET code_digest=$1,generation=generation+1,attempts=0,sends=sends+1,
           delivery='pending',expires_at=$2,resend_at=$3 WHERE environment=$4 AND token_hash=$5 RETURNING *`,
          [codeDigest(row.token_hash,row.generation+1,code),new Date(now()+600000),new Date(now()+60000),environment,row.token_hash],
        )).rows[0]!;
        return { ok: true, value: updated } as const;
      });
      return result.ok ? deliver(result.value,code) : result;
    },
    async verify(token: string, code: string): Promise<AuthResult<VerifiedSignup & { sessionToken: string }>> {
      return transaction(async db => {
        const row = await lockChallenge(db,token);
        if (!row || row.status !== 'pending') return failure('CHALLENGE_CLOSED');
        if (row.expires_at.getTime() <= now()) return failure('EXPIRED_CODE');
        if (row.attempts >= 5) return failure('TOO_MANY_ATTEMPTS');
        if (row.delivery !== 'sent') return failure('SERVICE_UNAVAILABLE');
        const matches = timingSafeEqual(Buffer.from(row.code_digest,'hex'),Buffer.from(codeDigest(row.token_hash,row.generation,code),'hex'));
        const existing = await db.query('SELECT id FROM bridle.auth_users WHERE environment=$1 AND email=$2', [environment,row.email]);
        if (!matches || existing.rowCount) {
          await db.query('UPDATE bridle.signup_challenges SET attempts=attempts+1 WHERE environment=$1 AND token_hash=$2', [environment,row.token_hash]);
          return failure(row.attempts === 4 ? 'TOO_MANY_ATTEMPTS' : 'INVALID_CODE');
        }
        const userId = randomUUID();
        const created = await db.query(
          `INSERT INTO bridle.auth_users (environment,id,email,full_name,password_hash,email_verified_at)
           VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (environment,email) DO NOTHING RETURNING id`,
          [environment,userId,row.email,row.full_name,row.password_hash,new Date(now())],
        );
        if (!created.rowCount) return failure('INVALID_CODE');
        const sessionToken = randomBytes(32).toString('hex');
        await db.query('INSERT INTO bridle.auth_sessions VALUES ($1,$2,$3,$4,$5)', [
          environment,randomUUID(),digest(sessionToken),userId,new Date(now()+86400000),
        ]);
        await db.query(
          `UPDATE bridle.signup_challenges SET status='used',password_hash=NULL,code_digest=NULL WHERE environment=$1 AND token_hash=$2`,
          [environment,row.token_hash],
        );
        return { ok: true, value: { userId,fullName:row.full_name,emailVerified:true,kycStatus:'unverified',sessionToken } } as const;
      });
    },
  };
}

export type RegistrationService = ReturnType<typeof createRegistration>;
