import type { FastifyInstance } from 'fastify';
import { tradeActions,type TradeAction } from '@bridle/domain';
import type { SessionResolver } from '../auth/session.js';
import { VerificationError,type VerificationService } from './service.js';

export function verificationRoutes(app:FastifyInstance,options:{service?:VerificationService;sessions:SessionResolver;webOrigin?:string}){
  const {service,sessions,webOrigin}=options;
  const errors={KYC_REQUIRED:[403,'Verify your identity before trading.'],POLICY_PENDING:[403,'Trading is not available for this account yet.'],
    PROVIDER_UNAVAILABLE:[503,'Identity verification is temporarily unavailable. Please try again later.'],
    INVALID_CALLBACK:[400,'This verification update could not be verified.'],NOT_FOUND:[404,'This verification was not found.'],
    CONFLICT:[409,'Refresh your verification status before continuing.'],ATTEMPT_LIMIT:[429,'Please wait before starting another identity check. Refresh your status for the next available time.']} as const;
  app.register(async scope=>{
    scope.decorateRequest('verificationOwner','');
    scope.addHook('onRequest',async(request,reply)=>{
      reply.header('Cache-Control','no-store');
      if(request.headers.origin&&request.headers.origin!==webOrigin)return reply.code(403).send({error:{code:'INVALID_REQUEST',message:'This request is not allowed.',requestId:request.id}});
      const session=await sessions.resolve(request);
      if(!session)return reply.code(401).send({error:{code:'AUTHENTICATION_REQUIRED',message:'Sign in to continue.',requestId:request.id}});
      request.verificationOwner=session.userId;
    });
    scope.setErrorHandler((error,request,reply)=>{
      if(error instanceof VerificationError){const [status,message]=errors[error.code];return reply.code(status).send({error:{code:error.code,message,retryAt:error.retryAt,requestId:request.id}});}
      const status=error instanceof Error&&'validation' in error?400:500;
      return reply.code(status).send({error:{code:status===400?'INVALID_REQUEST':'INTERNAL_ERROR',message:status===400?'Check the request and try again.':'Couldn’t load verification. Please try again.',requestId:request.id}});
    });
    const ready=()=>{if(!service)throw new VerificationError('PROVIDER_UNAVAILABLE');return service;};
    scope.get('/v1/kyc',request=>ready().status(request.verificationOwner!));
    const empty={type:'object',additionalProperties:false,properties:{}};
    scope.post('/v1/kyc/sessions',{schema:{body:empty}},request=>ready().start(request.verificationOwner!));
    for(const action of ['resume','submit','cancel'] as const)scope.post<{Params:{id:string}}>('/v1/kyc/sessions/:id/'+action,{
      schema:{params:{type:'object',required:['id'],properties:{id:{type:'string',pattern:'^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'}}},body:empty},
    },request=>ready().ownedAction(request.verificationOwner!,request.params.id,action));
    scope.post<{Body:{action:TradeAction}}>('/v1/trade/eligibility',{schema:{body:{type:'object',additionalProperties:false,required:['action'],
      properties:{action:{type:'string',enum:[...tradeActions]}}}}},async request=>{
      const current=await ready().status(request.verificationOwner!);
      return {action:request.body.action,...current.eligibility};
    });
  });
  // Raw-body signature verification is isolated to this route. ID artifacts are
  // neither accepted by its strict fixture protocol nor stored in its audit log.
  app.register(async scope=>{
    scope.removeContentTypeParser('application/json');
    scope.addContentTypeParser('application/json',{parseAs:'string'},(_request,body,done)=>done(null,body));
    scope.post<{Body:string}>('/v1/kyc/provider/callback',async(request,reply)=>{
      reply.header('Cache-Control','no-store');
      if(!service)return reply.code(503).send({error:{code:'PROVIDER_UNAVAILABLE',message:'Verification callback unavailable.'}});
      const headers=Object.fromEntries(Object.entries(request.headers).map(([key,value])=>[key,typeof value==='string'?value:undefined]));
      try{return await service.callback(request.body,headers);}
      catch(error){if(error instanceof VerificationError)return reply.code(400).send({error:{code:'INVALID_CALLBACK',message:'Verification callback rejected.'}});throw error;}
    });
  });
}
declare module 'fastify' {interface FastifyRequest {verificationOwner?:string;}}
