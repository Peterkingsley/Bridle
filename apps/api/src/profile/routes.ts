import type { FastifyInstance,FastifyReply,FastifyRequest } from 'fastify';
import type { ProfilePreferences } from '@bridle/domain';
import type { SessionResolver } from '../auth/session.js';
import type { ProfilePreferenceService } from './service.js';

export function profileRoutes(app:FastifyInstance,options:{service?:ProfilePreferenceService;sessions:SessionResolver}) {
  const requireSession=async(request:FastifyRequest,reply:FastifyReply)=>{const session=await options.sessions.resolve(request);if(!session){reply.code(401).send({error:{code:'AUTHENTICATION_REQUIRED',message:'Sign in to continue.',requestId:request.id}});return;}return session;};
  app.get('/v1/profile/preferences',async(request,reply)=>{const session=await requireSession(request,reply);if(!session)return;if(!options.service)return reply.code(503).send({error:{code:'INTERNAL_ERROR',message:'Profile preferences are currently unavailable.',requestId:request.id}});return options.service.read(session.userId);});
  app.post<{Body:Partial<ProfilePreferences>}>('/v1/profile/preferences',{schema:{body:{type:'object',additionalProperties:false,properties:{displayName:{type:'string',minLength:1,maxLength:60},appearance:{enum:['system','light','dark']},notifications:{type:'object',additionalProperties:false,properties:{transactions:{type:'boolean'},product:{type:'boolean'},marketing:{type:'boolean'}}}}}}},async(request,reply)=>{const session=await requireSession(request,reply);if(!session)return;if(!options.service)return reply.code(503).send({error:{code:'INTERNAL_ERROR',message:'Profile preferences are currently unavailable.',requestId:request.id}});try{return await options.service.update(session.userId,request.body);}catch{return reply.code(400).send({error:{code:'INVALID_REQUEST',message:'Check your profile details and try again.',requestId:request.id}});}});
}
