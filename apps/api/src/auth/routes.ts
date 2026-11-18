import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { SignupInput } from '@bridle/domain';
import type { RegistrationService, AuthResult } from './registration.js';

const tokenProperties = { challengeToken: { type: 'string', pattern: '^[a-f0-9]{64}$' } };
const tokenBody = { type: 'object', additionalProperties: false, required: ['challengeToken'], properties: tokenProperties };
const messages = {
  INVALID_CODE: 'That code is incorrect. Check it or request a new one.',
  EXPIRED_CODE: 'This code has expired. Request a new one to continue.',
  TOO_MANY_ATTEMPTS: 'Too many attempts. Request a new code to continue.',
  RESEND_COOLDOWN: 'Please wait before requesting another code.',
  RATE_LIMITED: 'Too many requests. Please try again later.',
  CHALLENGE_CLOSED: 'This verification is no longer available. Sign up again or log in.',
  SERVICE_UNAVAILABLE: 'Something went wrong. Try again in a moment.',
  INVALID_REQUEST: 'Check your details and try again.',
};

export function registrationRoutes(app: FastifyInstance, service?: RegistrationService, webOrigin?: string) {
  app.addHook('onRequest', async (request, reply) => {
    if (!request.url.startsWith('/v1/auth/signup')) return;
    reply.header('Cache-Control','no-store');
    if (request.headers.origin && request.headers.origin !== webOrigin) {
      return reply.code(403).send({ error: { code:'INVALID_REQUEST',message:'This request is not allowed.',requestId:request.id } });
    }
  });
  function send<T>(request: FastifyRequest, reply: FastifyReply, result: AuthResult<T>, status = 200) {
    if (result.ok) return reply.code(status).send(result.value);
    const code = result.code;
    const httpStatus = code === 'SERVICE_UNAVAILABLE' ? 503
      : ['TOO_MANY_ATTEMPTS','RESEND_COOLDOWN','RATE_LIMITED'].includes(code) ? 429
        : ['EXPIRED_CODE','CHALLENGE_CLOSED'].includes(code) ? 410 : 400;
    if (result.retryAfter) reply.header('Retry-After',result.retryAfter);
    return reply.code(httpStatus).send({ error: { code,message:messages[code],requestId:request.id,retryAfter:result.retryAfter } });
  }
  const unavailable = (request: FastifyRequest, reply: FastifyReply) => send(request,reply,{ ok:false,code:'SERVICE_UNAVAILABLE' });
  app.post<{ Body: SignupInput }>('/v1/auth/signup', { schema: { body: {
    type:'object', additionalProperties:false, required:['fullName','email','password'], properties: {
      fullName:{ type:'string',minLength:1,maxLength:100 }, email:{ type:'string',minLength:3,maxLength:254 },
      password:{ type:'string',minLength:8,maxLength:128 },
    },
  } } }, async (request, reply) => {
    if (!service) return unavailable(request,reply);
    return send(request,reply,await service.start(request.body,request.ip),202);
  });
  for (const action of ['resume','resend','cancel'] as const) {
    app.post<{ Body: { challengeToken: string } }>('/v1/auth/signup/' + action, { schema:{ body:tokenBody } }, async (request,reply) => {
      if (!service) return unavailable(request,reply);
      const token = request.body.challengeToken;
      if (action === 'cancel') { await service.cancel(token); return reply.code(204).send(); }
      const result = action === 'resume' ? await service.resume(token) : await service.resend(token,request.ip);
      return send(request,reply,result);
    });
  }
  app.post<{ Body: { challengeToken: string; code: string } }>('/v1/auth/signup/verify', {
    schema:{ body:{ ...tokenBody, required:['challengeToken','code'], properties:{ ...tokenProperties, code:{ type:'string',pattern:'^[0-9]{6}$' } } } },
  }, async (request,reply) => {
    if (!service) return unavailable(request,reply);
    const result = await service.verify(request.body.challengeToken,request.body.code);
    if (!result.ok) return send(request,reply,result);
    // Browser credentials stay in an HttpOnly cookie. Native clients use the bearer token.
    if (request.headers.origin) {
      const secure = webOrigin?.startsWith('https://') ? '; Secure' : '';
      reply.header('Set-Cookie','bridle_session=' + result.value.sessionToken + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400' + secure);
      const { userId,fullName,emailVerified,kycStatus } = result.value;
      return reply.send({ userId,fullName,emailVerified,kycStatus });
    }
    return reply.send(result.value);
  });
}
