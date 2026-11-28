import type { FastifyInstance,FastifyReply,FastifyRequest } from 'fastify';
import { loginValidation,resetPasswordValidation,type ChallengePurpose } from '@bridle/domain';
import type { Authentication } from './login.js';
import type { AuthChallenges } from './challenges.js';
import type { SessionResolver } from './session.js';
import { accessCredential,authenticatedBody,clearCredentials,cookieValue,writeCredentials } from './http.js';
import { fail,type Result } from './shared.js';

const token={type:'string',pattern:'^[a-f0-9]{64}$'};
const closedObject=(properties:Record<string,unknown>,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const challengeBody=closedObject({challengeToken:token});
const messages={
  INVALID_CREDENTIALS:'Email or password is incorrect. Check your details and try again.',
  AUTHENTICATION_REQUIRED:'Sign in to continue.',
  INVALID_CODE:'That code is incorrect. Check it or request a new one.',
  EXPIRED_CODE:'This code has expired. Request a new one to continue.',
  TOO_MANY_ATTEMPTS:'Too many attempts. Request a new code to continue.',
  RESEND_COOLDOWN:'Please wait before requesting another code.',
  RATE_LIMITED:'Too many requests. Please try again later.',
  CHALLENGE_CLOSED:'This verification is no longer available. Please start again.',
  SERVICE_UNAVAILABLE:'Something went wrong. Try again in a moment.',
  INVALID_REQUEST:'Check your details and try again.',
  PROVIDER_UNAVAILABLE:'This sign-in option isn’t available yet. Use your email and password.',
  INVALID_CALLBACK:'We couldn’t complete sign-in. Please try again.',
  ACCOUNT_LINK_REQUIRED:'Use your existing sign-in method to access this account. Linking requires verification in Security.',
  PASSWORD_UNAVAILABLE:'This account uses social sign-in. Continue with Google or Apple to access it.',
};
export function sendAuth<T>(request:FastifyRequest,reply:FastifyReply,result:Result<T>,status=200) {
  if(result.ok)return reply.code(status).send(result.value);
  const code=result.code;
  const http=code==='AUTHENTICATION_REQUIRED'||code==='INVALID_CREDENTIALS'?401:
    ['RATE_LIMITED','RESEND_COOLDOWN','TOO_MANY_ATTEMPTS'].includes(code)?429:
      ['EXPIRED_CODE','CHALLENGE_CLOSED'].includes(code)?410:
        ['SERVICE_UNAVAILABLE','PROVIDER_UNAVAILABLE'].includes(code)?503:400;
  if(result.retryAfter)reply.header('Retry-After',result.retryAfter);
  return reply.code(http).send({error:{code,message:messages[code],requestId:request.id,retryAfter:result.retryAfter}});
}
export function accessRoutes(app:FastifyInstance,options:{auth?:Authentication;challenges?:AuthChallenges;sessions:SessionResolver;webOrigin?:string}) {
  const {auth,challenges,sessions,webOrigin}=options;
  app.addHook('onRequest',async(request,reply)=>{
    if(!request.url.startsWith('/v1/auth/'))return;
    reply.header('Cache-Control','no-store');
    if(request.headers.origin&&request.headers.origin!==webOrigin)return reply.code(403).send({error:{code:'INVALID_REQUEST',message:'This request is not allowed.',requestId:request.id}});
  });
  app.post<{Body:{email:string;password:string;deviceLabel?:string}}>('/v1/auth/login',{schema:{body:closedObject({
    email:{type:'string',minLength:3,maxLength:254},password:{type:'string',minLength:1,maxLength:128},deviceLabel:{type:'string',minLength:1,maxLength:80},
  },['email','password'])}},async(request,reply)=>{
    if(!auth)return sendAuth(request,reply,fail('SERVICE_UNAVAILABLE'));
    if(Object.keys(loginValidation(request.body)).length)return sendAuth(request,reply,fail('INVALID_REQUEST'));
    const result=await auth.login(request.body.email,request.body.password,request.ip,request.body.deviceLabel);
    if(result.ok){
      await auth.logout(accessCredential(request),cookieValue(request,'bridle_refresh'));
      if(result.value.kind==='email_code')clearCredentials(reply,webOrigin);
    }
    if(result.ok&&result.value.kind==='authenticated')return reply.send({kind:'authenticated',account:authenticatedBody(request,reply,result.value.account,webOrigin)});
    return sendAuth(request,reply,result);
  });
  app.post<{Body:{refreshToken?:string}}>('/v1/auth/refresh',{schema:{body:closedObject({refreshToken:token},[])}},async(request,reply)=>{
    const credential=request.headers.origin?cookieValue(request,'bridle_refresh'):request.body.refreshToken;
    if(!auth||!credential||!/^[a-f0-9]{64}$/.test(credential)){clearCredentials(reply,webOrigin);return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));}
    const result=await auth.refresh(credential);
    if(!result.ok){clearCredentials(reply,webOrigin);return sendAuth(request,reply,result);}
    writeCredentials(request,reply,result.value,webOrigin);
    return request.headers.origin?reply.code(204).send():reply.send(result.value);
  });
  app.post<{Body:{refreshToken?:string}}>('/v1/auth/logout',{schema:{body:closedObject({refreshToken:token},[])}},async(request,reply)=>{
    if(!auth)return sendAuth(request,reply,fail('SERVICE_UNAVAILABLE'));
    await auth.logout(accessCredential(request),request.headers.origin?cookieValue(request,'bridle_refresh'):request.body.refreshToken);
    clearCredentials(reply,webOrigin);return reply.code(204).send();
  });
  app.get('/v1/auth/security',async(request,reply)=>{
    const session=await sessions.resolve(request);
    if(!auth||!session)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    const user=await auth.securityUser(session.userId);
    if(!user)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    return {passwordAvailable:!!user.password_hash,twoStepEnabled:user.second_factor_enabled};
  });
  app.post<{Body:{currentPassword:string;newPassword:string}}>('/v1/auth/security/password',{schema:{body:closedObject({currentPassword:{type:'string',minLength:1,maxLength:128},newPassword:{type:'string',minLength:8,maxLength:128}})}},async(request,reply)=>{
    const session=await sessions.resolve(request);
    if(!auth||!session)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    if(Object.keys(resetPasswordValidation(request.body.newPassword,request.body.newPassword)).length)return sendAuth(request,reply,fail('INVALID_REQUEST'));
    const result=await auth.changePassword(session.userId,request.body.currentPassword,request.body.newPassword);
    if(result.ok)clearCredentials(reply,webOrigin);
    return sendAuth(request,reply,result);
  });
  app.post('/v1/auth/security/two-step/start',async(request,reply)=>{
    const session=await sessions.resolve(request);
    if(!auth||!challenges||!session)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    const user=await auth.securityUser(session.userId);
    if(!user)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    return sendAuth(request,reply,await challenges.start('security_change',user.email,user,request.ip),202);
  });
  for(const action of ['resume','resend','cancel'] as const) app.post<{Body:{challengeToken:string}}>(`/v1/auth/security/two-step/${action}`,{schema:{body:challengeBody}},async(request,reply)=>{
    const session=await sessions.resolve(request);
    if(!challenges||!session)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    if(action==='cancel'){await challenges.cancel('security_change',request.body.challengeToken);return reply.code(204).send();}
    return sendAuth(request,reply,action==='resume'?await challenges.resume('security_change',request.body.challengeToken):await challenges.resend('security_change',request.body.challengeToken,request.ip));
  });
  app.post<{Body:{challengeToken:string;code:string;enabled:boolean}}>('/v1/auth/security/two-step/verify',{schema:{body:closedObject({challengeToken:token,code:{type:'string',pattern:'^[0-9]{6}$'},enabled:{type:'boolean'}})}},async(request,reply)=>{
    const session=await sessions.resolve(request);
    if(!auth||!challenges||!session)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    const proof=await challenges.verify('security_change',request.body.challengeToken,request.body.code);
    if(!proof.ok)return sendAuth(request,reply,proof);
    if(!('securityToken' in proof.value))return sendAuth(request,reply,fail('CHALLENGE_CLOSED'));
    return sendAuth(request,reply,await auth.setSecondFactor(session.userId,proof.value.securityToken,request.body.enabled));
  });
  app.get('/v1/auth/sessions',async(request,reply)=>{
    const session=await sessions.resolve(request);
    if(!auth||!session)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    return {devices:await auth.devices(session.userId,session.sessionId)};
  });
  app.post<{Body:{sessionId:string}}>('/v1/auth/sessions/revoke',{schema:{body:closedObject({sessionId:{type:'string',format:'uuid'}})}},async(request,reply)=>{
    const session=await sessions.resolve(request);
    if(!auth||!session)return sendAuth(request,reply,fail('AUTHENTICATION_REQUIRED'));
    const revoked=await auth.revoke(session.userId,request.body.sessionId);
    if(!revoked)return reply.code(404).send({error:{code:'NOT_FOUND',message:'Session not found.',requestId:request.id}});
    if(request.body.sessionId===session.sessionId)clearCredentials(reply,webOrigin);
    return reply.code(204).send();
  });
  app.post<{Body:{email:string}}>('/v1/auth/recovery',{schema:{body:closedObject({email:{type:'string',minLength:3,maxLength:254}})}},async(request,reply)=>{
    if(!auth)return sendAuth(request,reply,fail('SERVICE_UNAVAILABLE'));
    if(loginValidation({email:request.body.email,password:'present'}).email)return sendAuth(request,reply,fail('INVALID_REQUEST'));
    return sendAuth(request,reply,await auth.requestReset(request.body.email,request.ip),202);
  });
  for(const [path,purpose] of [['recovery','password_reset'],['login/code','login_second_factor']] as const satisfies ReadonlyArray<readonly[string,ChallengePurpose]>) {
    for(const action of ['resume','resend','cancel'] as const)app.post<{Body:{challengeToken:string}}>(`/v1/auth/${path}/${action}`,{schema:{body:challengeBody}},async(request,reply)=>{
      if(!challenges)return sendAuth(request,reply,fail('SERVICE_UNAVAILABLE'));
      const handle=request.body.challengeToken;
      if(action==='cancel'){await challenges.cancel(purpose,handle);return reply.code(204).send();}
      return sendAuth(request,reply,action==='resend'?await challenges.resend(purpose,handle,request.ip):await challenges.resume(purpose,handle));
    });
    app.post<{Body:{challengeToken:string;code:string;deviceLabel?:string}}>(`/v1/auth/${path}/verify`,{schema:{body:closedObject({
      challengeToken:token,code:{type:'string',pattern:'^[0-9]{6}$'},deviceLabel:{type:'string',maxLength:80},
    },['challengeToken','code'])}},async(request,reply)=>{
      if(!challenges)return sendAuth(request,reply,fail('SERVICE_UNAVAILABLE'));
      const result=await challenges.verify(purpose,request.body.challengeToken,request.body.code,request.body.deviceLabel);
      if(result.ok&&'account' in result.value)return reply.send(authenticatedBody(request,reply,result.value.account,webOrigin));
      return sendAuth(request,reply,result);
    });
  }
  app.post<{Body:{resetToken:string;password:string}}>('/v1/auth/recovery/reset',{schema:{body:closedObject({resetToken:token,password:{type:'string',minLength:8,maxLength:128}})}},async(request,reply)=>{
    if(!challenges)return sendAuth(request,reply,fail('SERVICE_UNAVAILABLE'));
    if(Object.keys(resetPasswordValidation(request.body.password,request.body.password)).length)return sendAuth(request,reply,fail('INVALID_REQUEST'));
    const result=await challenges.reset(request.body.resetToken,request.body.password);
    if(result.ok){clearCredentials(reply,webOrigin);return reply.code(204).send();}
    return sendAuth(request,reply,result);
  });
}
