import type { FastifyInstance } from 'fastify';
import type { IdentityProvider } from '@bridle/domain';
import type { SocialAuthentication } from './social.js';
import { sendAuth } from './access-routes.js';
import { accessCredential,authenticatedBody,clearCredentials,cookieValue } from './http.js';
import type { Authentication } from './login.js';
import { fail } from './shared.js';

const providerSchema={type:'string',enum:['google','apple']};
const tokenSchema={type:'string',pattern:'^[a-f0-9]{64}$'};
export function socialRoutes(app:FastifyInstance,service?:SocialAuthentication,webOrigin?:string,auth?:Authentication) {
  app.get('/v1/auth/providers',()=>service?.providers()??{google:false,apple:false});
  app.post<{Body:{provider:IdentityProvider;intent:'signup'|'login';codeChallenge:string}}>('/v1/auth/social/start',{schema:{body:{type:'object',additionalProperties:false,
    required:['provider','intent','codeChallenge'],properties:{provider:providerSchema,intent:{type:'string',enum:['signup','login']},codeChallenge:{type:'string',pattern:'^[A-Za-z0-9_-]{43}$'}}}}},async(request,reply)=>{
    if(!service)return sendAuth(request,reply,fail('PROVIDER_UNAVAILABLE'));
    return sendAuth(request,reply,await service.start(request.body.provider,request.body.intent,request.body.codeChallenge,request.ip));
  });
  app.post<{Body:{challengeToken:string}}>('/v1/auth/social/cancel',{schema:{body:{type:'object',additionalProperties:false,required:['challengeToken'],properties:{challengeToken:tokenSchema}}}},async(request,reply)=>{
    if(!service)return sendAuth(request,reply,fail('PROVIDER_UNAVAILABLE'));
    await service.cancel(request.body.challengeToken);return reply.code(204).send();
  });
  app.post<{Body:{provider:IdentityProvider;challengeToken:string;state:string;code?:string;idToken?:string;codeVerifier:string;deviceLabel?:string;fullName?:string}}>('/v1/auth/social/complete',{schema:{body:{type:'object',additionalProperties:false,
    required:['provider','challengeToken','state','codeVerifier'],anyOf:[{required:['code']},{required:['idToken']}],properties:{provider:providerSchema,challengeToken:tokenSchema,state:tokenSchema,
      code:{type:'string',minLength:1,maxLength:4096},idToken:{type:'string',minLength:1,maxLength:8192},codeVerifier:{type:'string',pattern:'^[A-Za-z0-9._~-]{43,128}$'},deviceLabel:{type:'string',maxLength:80},
      fullName:{type:'string',minLength:1,maxLength:100}}}}},async(request,reply)=>{
    if(!service)return sendAuth(request,reply,fail('PROVIDER_UNAVAILABLE'));
    const result=await service.complete(request.body,request.ip);
    if(result.ok){
      await auth?.logout(accessCredential(request),cookieValue(request,'bridle_refresh'));
      if(result.value.kind==='email_code')clearCredentials(reply,webOrigin);
    }
    if(result.ok&&result.value.kind==='authenticated')return reply.send({kind:'authenticated',account:authenticatedBody(request,reply,result.value.account,webOrigin)});
    return sendAuth(request,reply,result);
  });
}
