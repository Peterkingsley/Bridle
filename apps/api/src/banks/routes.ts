import type {FastifyInstance} from 'fastify';
import type {BankScope} from '@bridle/domain';
import type {SessionResolver} from '../auth/session.js';
import {BankError,type BankService} from './service.js';

export function bankRoutes(app:FastifyInstance,options:{banks?:BankService;sessions:SessionResolver;webOrigin?:string}){
  const messages={BANKS_UNAVAILABLE:[503,'Bank account lookup is currently unavailable. Please try again later.'],
    UNSUPPORTED_BANK:[422,'This bank is not supported for the selected country and currency.'],INVALID_ACCOUNT:[422,'We couldn’t verify this account number. Check the number and bank.'],
    LOOKUP_UNAVAILABLE:[503,'Account lookup is temporarily unavailable. Please try again.'],NAME_REVIEW_REQUIRED:[422,'This account needs a name review. It cannot be added yet.'],
    LOOKUP_EXPIRED:[409,'Account verification expired. Check the account again.'],LOOKUP_LIMIT:[429,'Too many account checks. Please try again later.'],NOT_FOUND:[404,'This bank account or verification was not found.']} as const;
  app.register(async scope=>{
    scope.decorateRequest('bankOwner','');
    scope.addHook('onRequest',async(request,reply)=>{
      reply.header('Cache-Control','no-store');
      if(request.headers.origin&&request.headers.origin!==options.webOrigin)return reply.code(403).send({error:{code:'INVALID_REQUEST',message:'This request is not allowed.'}});
      const session=await options.sessions.resolve(request);
      if(!session)return reply.code(401).send({error:{code:'AUTHENTICATION_REQUIRED',message:'Sign in to continue.'}});
      request.bankOwner=session.userId;
    });
    scope.setErrorHandler((error,request,reply)=>{
      if(error instanceof BankError){const [status,message]=messages[error.code];return reply.code(status).send({error:{code:error.code,message,requestId:request.id}});}
      const invalid=error instanceof Error&&'validation' in error;
      return reply.code(invalid?400:500).send({error:{code:invalid?'INVALID_REQUEST':'INTERNAL_ERROR',message:invalid?'Check the request and try again.':'Couldn’t load bank accounts. Please try again.',requestId:request.id}});
    });
    const ready=()=>{if(!options.banks)throw new BankError('BANKS_UNAVAILABLE');return options.banks;};
    const empty={type:'object',additionalProperties:false,properties:{}};
    const country={type:'string',pattern:'^[A-Z]{2}$'},currency={type:'string',pattern:'^[A-Z]{3}$'},uuid={type:'string',pattern:'^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'};
    scope.get('/v1/bank-accounts',{schema:{querystring:empty}},r=>ready().list(r.bankOwner!));
    scope.get<{Querystring:Partial<BankScope>}>('/v1/banks',{schema:{querystring:{type:'object',additionalProperties:false,properties:{country,currency},dependencies:{country:['currency'],currency:['country']}}}},r=>ready().catalog(r.query.country&&r.query.currency?{country:r.query.country,currency:r.query.currency}:undefined));
    scope.post<{Body:BankScope&{bankId:string;accountNumber:string}}>('/v1/bank-accounts/lookups',{schema:{body:{type:'object',additionalProperties:false,required:['country','currency','bankId','accountNumber'],properties:{country,currency,bankId:{type:'string',minLength:1,maxLength:80},accountNumber:{type:'string',pattern:'^[0-9]{4,34}$'}}}}},r=>ready().lookup(r.bankOwner!,r.body));
    scope.post<{Body:{lookupId:string;confirmed:true}}>('/v1/bank-accounts',{schema:{body:{type:'object',additionalProperties:false,required:['lookupId','confirmed'],properties:{lookupId:uuid,confirmed:{const:true}}}}},r=>ready().save(r.bankOwner!,r.body.lookupId));
    scope.get<{Params:{id:string};Querystring:BankScope}>('/v1/bank-accounts/:id',{schema:{params:{type:'object',additionalProperties:false,required:['id'],properties:{id:uuid}},querystring:{type:'object',additionalProperties:false,required:['country','currency'],properties:{country,currency}}}},r=>ready().selectable(r.bankOwner!,r.params.id,r.query));
  });
}
declare module 'fastify' {interface FastifyRequest {bankOwner?:string;}}
