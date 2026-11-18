import type { FastifyReply,FastifyRequest } from 'fastify';
import type { AccountProfile,SessionCredentials } from '@bridle/domain';

export function cookieValue(request:FastifyRequest,name:string) {
  return request.headers.cookie?.split(';').map(item=>item.trim()).find(item=>item.startsWith(name+'='))?.slice(name.length+1);
}
export function accessCredential(request:FastifyRequest) {
  return request.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]??cookieValue(request,'bridle_session');
}
function cookies(access:string,refresh:string,origin:string|undefined,clear=false) {
  const secure=origin?.startsWith('https://')?'; Secure':'';
  const base='; HttpOnly; SameSite=Strict'+secure;
  return [
    'bridle_session='+access+'; Path=/; Max-Age='+(clear?0:900)+base,
    'bridle_refresh='+refresh+'; Path=/v1/auth; Max-Age='+(clear?0:604800)+base,
  ];
}
export function writeCredentials(request:FastifyRequest,reply:FastifyReply,credentials:SessionCredentials,origin?:string) {
  if(request.headers.origin)reply.header('Set-Cookie',cookies(credentials.sessionToken??'',credentials.refreshToken??'',origin));
}
export function clearCredentials(reply:FastifyReply,origin?:string) {reply.header('Set-Cookie',cookies('','',origin,true));}
export function authenticatedBody<T extends AccountProfile&SessionCredentials>(request:FastifyRequest,reply:FastifyReply,account:T,origin?:string) {
  writeCredentials(request,reply,account,origin);
  if(!request.headers.origin)return account;
  const {sessionToken:_access,refreshToken:_refresh,...publicAccount}=account;
  void _access;void _refresh;
  return publicAccount;
}
