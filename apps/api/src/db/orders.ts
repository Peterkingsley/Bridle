import type { Environment, OrderProjection } from '@bridle/domain';
import type { Pool } from 'pg';

export interface OrderReader {
  findForOwner(environment: Environment, userId: string, orderId: string): Promise<OrderProjection | null>;
}

export function createOrderReader(pool: Pick<Pool, 'query'>): OrderReader {
  return {
    async findForOwner(environment, userId, orderId) {
      const result = await pool.query<Omit<OrderProjection, 'updatedAt'> & { updatedAt: Date }>(
        `SELECT id, side, status, revision, updated_at AS "updatedAt"
          FROM bridle.orders WHERE environment = $1 AND user_id = $2 AND id = $3`,
        [environment, userId, orderId],
      );
      const order = result.rows[0];
      return order ? { ...order, updatedAt: order.updatedAt.toISOString() } : null;
    },
  };
}
