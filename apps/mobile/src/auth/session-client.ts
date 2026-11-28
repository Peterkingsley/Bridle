import type { AuthErrorCode,SessionCredentials,VerificationErrorCode,BankErrorCode,BuyErrorCode,FundingErrorCode,SellErrorCode } from '@bridle/domain';

export class AccountError extends Error {
  constructor(public code:AuthErrorCode|VerificationErrorCode|BankErrorCode|BuyErrorCode|FundingErrorCode|SellErrorCode,message:string,public retryAfter?:number,public status?:number){super(message);}
}
export function createAccountClient(options:{baseUrl:()=>string|undefined;fetcher?:typeof fetch;
  storage:{read:()=>Promise<SessionCredentials|null>;write:(value:SessionCredentials)=>Promise<void>;clear:()=>Promise<void>;requiresTokens:boolean};onExpired:()=>void}) {
  let refreshing:Promise<void>|undefined;
  const fetcher=options.fetcher??((...args:Parameters<typeof fetch>)=>fetch(...args));
  async function raw<T>(path:string,body?:unknown,signal?:AbortSignal):Promise<T> {
    const base=options.baseUrl();
    if(!base)throw new AccountError('SERVICE_UNAVAILABLE','Account access is currently unavailable. Please try again later.');
    const controller=new AbortController(),abort=()=>controller.abort();
    signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
    const timeout=setTimeout(abort,10000);
    try {
      const credentials=await options.storage.read();
      const response=await fetcher(base.replace(/\/$/,'')+path,{method:body===undefined?'GET':'POST',credentials:'include',signal:controller.signal,
        headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'}),
          ...(credentials?.sessionToken?{Authorization:'Bearer '+credentials.sessionToken}:{})},
        body:body===undefined?undefined:JSON.stringify(body)});
      if(response.status===204)return undefined as T;
      const result=await response.json();
      if(!response.ok)throw new AccountError(result.error?.code??'SERVICE_UNAVAILABLE',result.error?.message??'Something went wrong. Try again in a moment.',result.error?.retryAfter,response.status);
      return result as T;
    }catch(error){
      if(error instanceof AccountError)throw error;
      throw new AccountError('SERVICE_UNAVAILABLE','Couldn’t connect. Check your connection and try again.');
    }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
  }
  async function expire() {try{await options.storage.clear();}finally{options.onExpired();}}
  async function renew() {
    refreshing??=(async()=>{
      const credentials=await options.storage.read();
      if(options.storage.requiresTokens&&!credentials?.refreshToken){await expire();throw new AccountError('AUTHENTICATION_REQUIRED','Sign in to continue.');}
      try {
        const next=await raw<SessionCredentials|undefined>('/v1/auth/refresh',credentials?.refreshToken?{refreshToken:credentials.refreshToken}:{});
        if(next?.sessionToken&&next.refreshToken)await options.storage.write(next);
        else if(options.storage.requiresTokens)throw new AccountError('AUTHENTICATION_REQUIRED','Sign in to continue.');
      }catch(error){
        if(error instanceof AccountError&&error.code==='AUTHENTICATION_REQUIRED')await expire();
        throw error;
      }
    })().finally(()=>{refreshing=undefined;});
    return refreshing;
  }
  return {
    async request<T>(path:string,body?:unknown,signal?:AbortSignal):Promise<T> {
      try{return await raw<T>(path,body,signal);}
      catch(error){
        const protectedPath=path==='/v1/session'||path==='/v1/home'||path.startsWith('/v1/auth/sessions')||path.startsWith('/v1/auth/security')||path==='/v1/banks'||path.startsWith('/v1/banks?')||path==='/v1/bank-accounts'||path.startsWith('/v1/bank-accounts/')||path.startsWith('/v1/buy/')||path.startsWith('/v1/sell/')||path.startsWith('/v1/profile/');
        if(!(error instanceof AccountError)||error.code!=='AUTHENTICATION_REQUIRED'||!protectedPath)throw error;
        await renew();
        try{return await raw<T>(path,body,signal);}
        catch(retryError){if(retryError instanceof AccountError&&retryError.code==='AUTHENTICATION_REQUIRED')await expire();throw retryError;}
      }
    },
    async download(path:string,accept:string):Promise<Response> {
      const send=async()=>{
        const base=options.baseUrl();
        if(!base)throw new AccountError('SERVICE_UNAVAILABLE','Account access is currently unavailable. Please try again later.');
        const credentials=await options.storage.read();
        const response=await fetcher(base.replace(/\/$/,'')+path,{method:'GET',credentials:'include',headers:{Accept:accept,...(credentials?.sessionToken?{Authorization:'Bearer '+credentials.sessionToken}:{})}});
        if(response.ok)return response;
        let result:unknown;
        try{result=await response.json();}catch{result={};}
        const error=result as {error?:{code?:AuthErrorCode|VerificationErrorCode|BankErrorCode|BuyErrorCode|FundingErrorCode|SellErrorCode;message?:string;retryAfter?:number}};
        throw new AccountError(error.error?.code??'SERVICE_UNAVAILABLE',error.error?.message??'Something went wrong. Try again in a moment.',error.error?.retryAfter,response.status);
      };
      try{return await send();}
      catch(error){
        const protectedPath=path.startsWith('/v1/received/');
        if(!(error instanceof AccountError)||error.code!=='AUTHENTICATION_REQUIRED'||!protectedPath)throw error;
        await renew();
        try{return await send();}
        catch(retryError){if(retryError instanceof AccountError&&retryError.code==='AUTHENTICATION_REQUIRED')await expire();throw retryError;}
      }
    },
    raw,
  };
}
