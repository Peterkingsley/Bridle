import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import type { SessionResolver } from './session.js';

export function createStoredSessions(pool: Pool, environment: 'mock' | 'sandbox'): SessionResolver {
  return {
    async resolve(request) {
      const bearer = request.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      const cookie = request.headers.cookie?.split(';').map(item=>item.trim()).find(item=>item.startsWith('bridle_session='))?.slice(15);
      const token = bearer ?? cookie;
      if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
      const result = await pool.query<import('@bridle/domain').SessionContext>(
        `SELECT s.user_id::text AS "userId",s.id::text AS "sessionId",
          u.full_name AS "fullName",true AS "emailVerified",u.kyc_status AS "kycStatus"
         FROM bridle.auth_sessions s JOIN bridle.auth_users u ON (s.environment=u.environment AND s.user_id=u.id)
         WHERE s.environment=$1 AND s.token_hash=$2 AND s.expires_at > now() AND s.revoked_at IS NULL AND u.email_verified_at IS NOT NULL`,
        [environment,createHash('sha256').update(token).digest('hex')],
      );
      return result.rows[0] ?? null;
    },
  };
}
