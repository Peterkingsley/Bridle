import type {FastifyInstance} from 'fastify';
import type {BuyDraftInput} from '@bridle/domain';
import type {SessionResolver} from '../auth/session.js';
import {VerificationError} from '../kyc/service.js';
import {BuyError,type BuyService} from './service.js';
export function buyRoutes(app:FastifyInstance,options:{buy?:BuyService;sessions:SessionResolver;webOrigin?:string}){
 const messages={BUY_UNAVAILABLE:[503,'Buying crypto is currently unavailable. Please try again later.'],BUY_NOT_FOUND:[404,'This Buy draft was not found.'],BUY_CONFLICT:[409,'Your purchase draft changed. Reload it before continuing.'],BUY_UNSUPPORTED:[422,'This fiat, token and network combination is not supported.'],BUY_INVALID_AMOUNT:[422,'Enter an amount within the displayed limits and currency precision.'],BUY_INVALID_DESTINATION:[422,'Check the receiving address and any required destination tag for this network.'],BUY_INVALID_BANK:[422,'Choose a verified payment account for this country and currency.'],BUY_QUOTE_EXPIRED:[409,'This quote expired. Get a new quote and review it before confirming.'],BUY_QUOTE_CHANGED:[409,'This quote changed. Review the latest quote before confirming.'],BUY_QUOTE_LIMIT:[429,'Too many quote requests. Please try again later.']} as const;
 app.register(async scope=>{
  scope.decorateRequest('buyOwner','');
  scope.addHook('onRequest',async(request,reply)=>{
   reply.header('Cache-Control','no-store');
   if(request.headers.origin&&request.headers.origin!==options.webOrigin)return reply.code(403).send({error:{code:'INVALID_REQUEST',message:'This request is not allowed.'}});
   const session=await options.sessions.resolve(request);if(!session)return reply.code(401).send({error:{code:'AUTHENTICATION_REQUIRED',message:'Sign in to continue.'}});request.buyOwner=session.userId;
  });
  scope.setErrorHandler((error,request,reply)=>{
   if(error instanceof BuyError){const [status,message]=messages[error.code];return reply.code(status).send({error:{code:error.code,message,requestId:request.id}});}
   if(error instanceof VerificationError)return reply.code(403).send({error:{code:error.code,message:'Verify your identity and trading eligibility before continuing.',requestId:request.id}});
   const invalid=error instanceof Error&&'validation' in error;return reply.code(invalid?400:500).send({error:{code:invalid?'INVALID_REQUEST':'INTERNAL_ERROR',message:invalid?'Check the request and try again.':'Couldn’t load your purchase. Please try again.',requestId:request.id}});
  });
  const ready=()=>{if(!options.buy)throw new BuyError('BUY_UNAVAILABLE');return options.buy;};
  const empty={type:'object',additionalProperties:false,properties:{}},uuid={type:'string',pattern:'^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'},revision={type:'integer',minimum:0},pairId={type:'string',minLength:1,maxLength:80},amount={type:'string',maxLength:60};
  const params={type:'object',additionalProperties:false,required:['id'],properties:{id:uuid}};
  scope.get('/v1/buy/catalog',{schema:{querystring:empty}},()=>ready().catalog());
  scope.get('/v1/buy/draft',{schema:{querystring:empty}},r=>ready().get(r.buyOwner!));
  scope.get<{Params:{id:string}}>('/v1/buy/drafts/:id',{schema:{params,querystring:empty}},r=>ready().get(r.buyOwner!,r.params.id));
  scope.post('/v1/buy/drafts',{schema:{body:empty}},r=>ready().create(r.buyOwner!));
  scope.post<{Params:{id:string};Body:BuyDraftInput&{revision:number}}>('/v1/buy/drafts/:id',{schema:{params,body:{type:'object',additionalProperties:false,required:['revision','pairId','amount','address','tag','bankAccountId'],properties:{revision,pairId,amount,address:{type:'string',maxLength:200},tag:{type:'string',maxLength:32},bankAccountId:{anyOf:[uuid,{type:'null'}]}}}}},r=>ready().update(r.buyOwner!,r.params.id,r.body.revision,r.body));
  scope.post<{Body:{pairId:string;amount:string}}>('/v1/buy/estimate',{schema:{body:{type:'object',additionalProperties:false,required:['pairId','amount'],properties:{pairId,amount}}}},r=>ready().estimate(r.buyOwner!,r.body.pairId,r.body.amount));
  scope.post<{Params:{id:string};Body:{revision:number}}>('/v1/buy/drafts/:id/quote',{schema:{params,body:{type:'object',additionalProperties:false,required:['revision'],properties:{revision}}}},r=>ready().issue(r.buyOwner!,r.params.id,r.body.revision));
  scope.post<{Params:{id:string};Body:{revision:number;quoteId:string;quoteVersion:number;idempotencyKey:string;consent:true}}>('/v1/buy/drafts/:id/confirm',{schema:{params,body:{type:'object',additionalProperties:false,required:['revision','quoteId','quoteVersion','idempotencyKey','consent'],properties:{revision,quoteId:uuid,quoteVersion:{type:'integer',minimum:1},idempotencyKey:uuid,consent:{const:true}}}}},r=>ready().confirm(r.buyOwner!,r.params.id,r.body));
 });
}
declare module 'fastify'{interface FastifyRequest{buyOwner?:string;}}
