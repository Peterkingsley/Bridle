import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';

export const supportTopics=['trade','account','verification','bank','security','other'] as const;
export type SupportTopic=typeof supportTopics[number];
export type SupportRequest={id:string;topic:SupportTopic;message:string;orderId?:string;status:'open'|'closed';createdAt:string};
type CreateRequest={topic:SupportTopic;message:string;orderId?:string;idempotencyKey:string};

export function createSupportService(pool:Pool,environment:'mock'|'sandbox') {
  const map=(row:{id:string;topic:SupportTopic;message:string;order_id:string|null;status:'open'|'closed';created_at:Date}):SupportRequest=>({id:row.id,topic:row.topic,message:row.message,orderId:row.order_id??undefined,status:row.status,createdAt:row.created_at.toISOString()});
  return {
    async create(userId:string,input:CreateRequest):Promise<SupportRequest> {
      if(!supportTopics.includes(input.topic)||input.message.trim().length<1||input.message.trim().length>2000||!/^[-_A-Za-z0-9]{16,128}$/.test(input.idempotencyKey))throw RangeError('Invalid support request');
      if(input.orderId){const order=(await pool.query('SELECT 1 FROM bridle.orders WHERE environment=$1 AND id=$2 AND user_id=$3',[environment,input.orderId,userId])).rowCount;if(!order)throw Object.assign(Error('Order not found'),{code:'ORDER_NOT_FOUND'});}
      const existing=(await pool.query<{id:string;topic:SupportTopic;message:string;order_id:string|null;status:'open'|'closed';created_at:Date}>('SELECT id,topic,message,order_id,status,created_at FROM bridle.support_requests WHERE environment=$1 AND user_id=$2 AND idempotency_key=$3',[environment,userId,input.idempotencyKey])).rows[0];
      if(existing)return map(existing);
      const result=await pool.query<{id:string;topic:SupportTopic;message:string;order_id:string|null;status:'open'|'closed';created_at:Date}>('INSERT INTO bridle.support_requests(environment,user_id,topic,message,order_id,idempotency_key) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,topic,message,order_id,status,created_at',[environment,userId,input.topic,input.message.trim(),input.orderId??null,input.idempotencyKey]);
      return map(result.rows[0]!);
    },
    async list(userId:string):Promise<SupportRequest[]> { const rows=(await pool.query<{id:string;topic:SupportTopic;message:string;order_id:string|null;status:'open'|'closed';created_at:Date}>('SELECT id,topic,message,order_id,status,created_at FROM bridle.support_requests WHERE environment=$1 AND user_id=$2 ORDER BY created_at DESC LIMIT 50',[environment,userId])).rows;return rows.map(map); },
  };
}
export type SupportService=ReturnType<typeof createSupportService>;
export const supportIdempotencyKey=()=>randomUUID().replace(/-/g,'');
