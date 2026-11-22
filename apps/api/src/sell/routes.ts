import type {FastifyInstance} from 'fastify';
import type {SellDraftInput} from '@bridle/domain';
import type {SessionResolver} from '../auth/session.js';
import {VerificationError} from '../kyc/service.js';
import {SellError,type SellService} from './service.js';
export function sellRoutes(app:FastifyInstance,options:{sell?:SellService;sessions:SessionResolver;webOrigin?:string}){
 const messages={SELL_UNAVAILABLE:[503,'Selling crypto is currently unavailable. Please try again later.'],SELL_NOT_FOUND:[404,'This Sell draft was not found.'],SELL_CONFLICT:[409,'Your sale draft changed. Reload it before continuing.'],SELL_UNSUPPORTED:[422,'This fiat, token and network combination is not supported.'],SELL_INVALID_AMOUNT:[422,'Enter an amount within the displayed limits and token precision.'],SELL_INVALID_BANK:[422,'Choose a verified payout account for this country and currency.'],SELL_QUOTE_EXPIRED:[409,'This quote expired. Get a new quote and review it before confirming.'],SELL_QUOTE_CHANGED:[409,'This quote changed. Review the latest quote before confirming.'],SELL_QUOTE_LIMIT:[429,'Too many quote requests. Please try again later.']} as const;
 app.register(async scope=>{
  scope.decorateRequest('sellOwner','');
  scope.addHook('onRequest',async(request,reply)=>{
   reply.header('Cache-Control','no-store');
   if(request.headers.origin&&request.headers.origin!==options.webOrigin)return reply.code(403).send({error:{code:'INVALID_REQUEST',message:'This request is not allowed.'}});
   const session=await options.sessions.resolve(request);if(!session)return reply.code(401).send({error:{code:'AUTHENTICATION_REQUIRED',message:'Sign in to continue.'}});request.sellOwner=session.userId;
  });
  scope.setErrorHandler((error,request,reply)=>{
   if(error instanceof SellError){const [status,message]=messages[error.code];return reply.code(status).send({error:{code:error.code,message,requestId:request.id}});}
   if(error instanceof VerificationError)return reply.code(403).send({error:{code:error.code,message:'Verify your identity and trading eligibility before continuing.',requestId:request.id}});
   const invalid=error instanceof Error&&'validation' in error;return reply.code(invalid?400:500).send({error:{code:invalid?'INVALID_REQUEST':'INTERNAL_ERROR',message:invalid?'Check the request and try again.':'Couldn’t load your sale. Please try again.',requestId:request.id}});
  });
  const ready=()=>{if(!options.sell)throw new SellError('SELL_UNAVAILABLE');return options.sell;};
  const empty={type:'object',additionalProperties:false,properties:{}},uuid={type:'string',pattern:'^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'},revision={type:'integer',minimum:0},pairId={type:'string',minLength:1,maxLength:80},amount={type:'string',maxLength:60};
  const params={type:'object',additionalProperties:false,required:['id'],properties:{id:uuid}};
  scope.get('/v1/sell/catalog',{schema:{querystring:empty}},()=>ready().catalog());
  scope.get('/v1/sell/draft',{schema:{querystring:empty}},r=>ready().get(r.sellOwner!));
  scope.get<{Params:{id:string}}>('/v1/sell/drafts/:id',{schema:{params,querystring:empty}},r=>ready().get(r.sellOwner!,r.params.id));
  scope.post('/v1/sell/drafts',{schema:{body:empty}},r=>ready().create(r.sellOwner!));
  scope.post<{Params:{id:string};Body:SellDraftInput&{revision:number}}>('/v1/sell/drafts/:id',{schema:{params,body:{type:'object',additionalProperties:false,required:['revision','pairId','amount','bankAccountId'],properties:{revision,pairId,amount,bankAccountId:{anyOf:[uuid,{type:'null'}]}}}}},r=>ready().update(r.sellOwner!,r.params.id,r.body.revision,r.body));
  scope.post<{Body:{pairId:string;amount:string}}>('/v1/sell/estimate',{schema:{body:{type:'object',additionalProperties:false,required:['pairId','amount'],properties:{pairId,amount}}}},r=>ready().estimate(r.sellOwner!,r.body.pairId,r.body.amount));
  scope.post<{Params:{id:string};Body:{revision:number}}>('/v1/sell/drafts/:id/quote',{schema:{params,body:{type:'object',additionalProperties:false,required:['revision'],properties:{revision}}}},r=>ready().issue(r.sellOwner!,r.params.id,r.body.revision));
  scope.post<{Params:{id:string};Body:{revision:number;quoteId:string;quoteVersion:number;idempotencyKey:string;consent:true}}>('/v1/sell/drafts/:id/confirm',{schema:{params,body:{type:'object',additionalProperties:false,required:['revision','quoteId','quoteVersion','idempotencyKey','consent'],properties:{revision,quoteId:uuid,quoteVersion:{type:'integer',minimum:1},idempotencyKey:uuid,consent:{const:true}}}}},r=>ready().confirm(r.sellOwner!,r.params.id,r.body));
 });
}
declare module 'fastify'{interface FastifyRequest{sellOwner?:string;}}
