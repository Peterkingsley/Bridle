import type {FastifyInstance} from 'fastify';
import type {SessionResolver} from '../auth/session.js';
import {VerificationError} from '../kyc/service.js';
import {FundingError,type FundingService} from './service.js';
export function fundingRoutes(app:FastifyInstance,options:{service?:FundingService;sessions:SessionResolver;webOrigin?:string}){
 const messages={FUNDING_UNAVAILABLE:[503,'Payment instructions and delivery are currently unavailable. Please try again later.'],FUNDING_NOT_FOUND:[404,'This Buy order was not found.'],FUNDING_CONFLICT:[409,'Refresh this order before continuing.'],FUNDING_EXPIRED:[409,'These payment instructions expired. Do not transfer to them.'],FUNDING_INVALID_EVENT:[400,'Funding event rejected.'],FUNDING_EVENT_CONFLICT:[409,'Funding event conflicts with its recorded identity.']} as const;
 const ready=()=>{if(!options.service)throw new FundingError('FUNDING_UNAVAILABLE');return options.service;};
 app.register(async scope=>{
  scope.decorateRequest('fundingOwner','');scope.addHook('onRequest',async(request,reply)=>{reply.header('Cache-Control','no-store');if(request.headers.origin&&request.headers.origin!==options.webOrigin)return reply.code(403).send({error:{code:'INVALID_REQUEST',message:'This request is not allowed.'}});const session=await options.sessions.resolve(request);if(!session)return reply.code(401).send({error:{code:'AUTHENTICATION_REQUIRED',message:'Sign in to continue.'}});request.fundingOwner=session.userId;});
  scope.setErrorHandler((error,request,reply)=>{if(error instanceof FundingError){const [status,message]=messages[error.code];return reply.code(status).send({error:{code:error.code,message,requestId:request.id}});}if(error instanceof VerificationError)return reply.code(403).send({error:{code:error.code,message:'Trading eligibility needs review before new instructions can be issued.'}});const invalid=error instanceof Error&&'validation' in error;return reply.code(invalid?400:500).send({error:{code:invalid?'INVALID_REQUEST':'INTERNAL_ERROR',message:invalid?'Check the request and try again.':'Couldn’t load this order. Please try again.'}});});
  const empty={type:'object',additionalProperties:false,properties:{}},params={type:'object',additionalProperties:false,required:['id'],properties:{id:{type:'string',pattern:'^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'}}};
  scope.get<{Params:{id:string}}>('/v1/buy/orders/:id/funding',{schema:{params,querystring:empty}},r=>ready().status(r.fundingOwner!,r.params.id));
  scope.post<{Params:{id:string}}>('/v1/buy/orders/:id/instructions',{schema:{params,body:empty}},r=>ready().issue(r.fundingOwner!,r.params.id));
  scope.post<{Params:{id:string}}>('/v1/buy/orders/:id/report',{schema:{params,body:empty}},r=>ready().report(r.fundingOwner!,r.params.id));
  scope.get<{Params:{id:string}}>('/v1/buy/orders/:id/receipt',{schema:{params,querystring:empty}},r=>ready().receipt(r.fundingOwner!,r.params.id));
 });
 app.register(async scope=>{scope.removeContentTypeParser('application/json');scope.addContentTypeParser('application/json',{parseAs:'string'},(_request,body,done)=>done(null,body));scope.post<{Body:string}>('/v1/buy/provider/events',async(request,reply)=>{reply.header('Cache-Control','no-store');try{return await ready().callback(request.body,Object.fromEntries(Object.entries(request.headers).map(([k,v])=>[k,typeof v==='string'?v:undefined])));}catch(e){if(e instanceof FundingError){const [status,message]=messages[e.code];return reply.code(status).send({error:{code:e.code,message}});}throw e;}});});
}
declare module 'fastify'{interface FastifyRequest{fundingOwner?:string;}}
