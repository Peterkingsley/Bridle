import { accountRequest } from '../auth/api';
export const topics=['trade','account','verification','bank','security','other'] as const;
export type SupportTopic=typeof topics[number];
export type SupportRequest={id:string;topic:SupportTopic;message:string;orderId?:string;status:'open'|'closed';createdAt:string};
export const supportRequests=()=>accountRequest<{requests:SupportRequest[]}>('/v1/support/requests');
export const createSupportRequest=(input:{topic:SupportTopic;message:string;orderId?:string;idempotencyKey:string})=>accountRequest<{request:SupportRequest;delivery:'mock'}>('/v1/support/requests',input);
