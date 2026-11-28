import Fastify from 'fastify';
import type { ApiError, ErrorCode } from '@bridle/domain';
import type { Config } from './config.js';
import { noSession, type SessionResolver } from './auth/session.js';
import type { OrderReader } from './db/orders.js';
import { createMockHomeProvider, type HomePreviewProvider } from './providers/home.js';
import type { RegistrationService } from './auth/registration.js';
import { registrationRoutes } from './auth/routes.js';
import { accessRoutes } from './auth/access-routes.js';
import { socialRoutes } from './auth/social-routes.js';
import type { Authentication } from './auth/login.js';
import type { AuthChallenges } from './auth/challenges.js';
import type { SocialAuthentication } from './auth/social.js';
import type { VerificationService } from './kyc/service.js';
import { verificationRoutes } from './kyc/routes.js';
import type {HomeReader} from './db/home.js';
import {createRates,type RatesService} from './rates/service.js';
import {ratesRoutes} from './rates/routes.js';
import {bankRoutes} from './banks/routes.js';
import type {BankService} from './banks/service.js';
import {sellRoutes} from './sell/routes.js';
import type {SellService} from './sell/service.js';
import {buyRoutes} from './buy/routes.js';
import type {BuyService} from './buy/service.js';
import {fundingRoutes} from './funding/routes.js';
import type {FundingService} from './funding/service.js';
import {receivedRoutes} from './received/routes.js';
import type {ReceivedService} from './received/service.js';
import type {ProfilePreferenceService} from './profile/service.js';
import {profileRoutes} from './profile/routes.js';
import type {SupportService} from './support/service.js';
import {supportRoutes} from './support/routes.js';

export function createApp(
  config: Config,
  dependencies: { sessions?: SessionResolver; home?: HomePreviewProvider; orders?: OrderReader; registration?: RegistrationService;
    auth?:Authentication;challenges?:AuthChallenges;social?:SocialAuthentication;verification?:VerificationService;homeOverview?:HomeReader;rates?:RatesService;banks?:BankService;buy?:BuyService;sell?:SellService;funding?:FundingService;received?:ReceivedService;profile?:ProfilePreferenceService;support?:SupportService } = {},
) {
  const app = Fastify({ logger:false,bodyLimit:16384,ajv:{customOptions:{removeAdditional:false}} });
  const home = dependencies.home ?? createMockHomeProvider();
  const sessions = dependencies.sessions ?? noSession;

  const error = (code: ErrorCode, message: string, requestId: string): ApiError => ({
    error: { code, message, requestId },
  });

  app.addHook('onRequest', async (request,reply) => {
    if (config.webOrigin && request.headers.origin === config.webOrigin) {
      reply.header('Access-Control-Allow-Origin',config.webOrigin);
      reply.header('Access-Control-Allow-Credentials','true');
      reply.header('Vary','Origin');
    }
  });
  app.options('/*', async (request,reply) => {
    if (!config.webOrigin || request.headers.origin !== config.webOrigin) return reply.code(403).send();
    reply.header('Access-Control-Allow-Methods','GET,POST,OPTIONS');
    reply.header('Access-Control-Allow-Headers','Content-Type,Authorization');
    return reply.code(204).send();
  });
  registrationRoutes(app,dependencies.registration,config.webOrigin);
  accessRoutes(app,{auth:dependencies.auth,challenges:dependencies.challenges,sessions,webOrigin:config.webOrigin});
  socialRoutes(app,dependencies.social,config.webOrigin,dependencies.auth);
  verificationRoutes(app,{service:dependencies.verification,sessions,webOrigin:config.webOrigin});
  bankRoutes(app,{banks:dependencies.banks,sessions,webOrigin:config.webOrigin});
  buyRoutes(app,{buy:dependencies.buy,sessions,webOrigin:config.webOrigin});
  sellRoutes(app,{sell:dependencies.sell,sessions,webOrigin:config.webOrigin});
  fundingRoutes(app,{service:dependencies.funding,sessions,webOrigin:config.webOrigin});
  receivedRoutes(app,{service:dependencies.received,sessions,webOrigin:config.webOrigin});
  profileRoutes(app,{service:dependencies.profile,sessions});
  supportRoutes(app,{service:dependencies.support,sessions});
  // App construction without a reference reader fails closed, never fetches live
  // data implicitly and never falls back to sample prices.
  ratesRoutes(app,dependencies.rates??createRates({...config.rates,mode:config.rates.mode==='reference'?'unavailable':config.rates.mode}));

  app.get('/health', () => ({ status: 'ok', environment: config.environment, providerMode: home.mode }));
  app.get('/v1/preview/home', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return home.getHome();
  });
  app.get('/v1/session', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const session = await sessions.resolve(request);
    if (!session) return reply.code(401).send(error('AUTHENTICATION_REQUIRED', 'Sign in to continue.', request.id));
    return { userId:session.userId,fullName:session.fullName,emailVerified:session.emailVerified,kycStatus:session.kycStatus };
  });
  app.get('/v1/home',{schema:{querystring:{type:'object',additionalProperties:false,properties:{}}}},async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    const session=await sessions.resolve(request);
    if(!session)return reply.code(401).send(error('AUTHENTICATION_REQUIRED','Sign in to continue.',request.id));
    if(!dependencies.homeOverview)return reply.code(503).send(error('INTERNAL_ERROR','Your Home summary is currently unavailable.',request.id));
    const overview=await dependencies.homeOverview.forOwner(config.environment,session.userId);
    if(overview.userId!==session.userId||overview.dataMode!=='account')throw Error('Invalid Home owner or data mode');
    return overview;
  });
  app.get<{ Params: { orderId: string } }>('/v1/orders/:orderId', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const session = await sessions.resolve(request);
    if (!session) return reply.code(401).send(error('AUTHENTICATION_REQUIRED', 'Sign in to continue.', request.id));
    const { orderId } = request.params;
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(orderId)) {
      return reply.code(400).send(error('INVALID_REQUEST', 'Check the order ID and try again.', request.id));
    }
    const order = await dependencies.orders?.findForOwner(config.environment, session.userId, orderId);
    if (!order) return reply.code(404).send(error('NOT_FOUND', 'This order was not found.', request.id));
    return { id: order.id, side: order.side, status: order.status, revision: order.revision, updatedAt: order.updatedAt };
  });

  app.setNotFoundHandler((request, reply) => reply.code(404).send(error('NOT_FOUND', 'This route was not found.', request.id)));
  app.setErrorHandler((failure, request, reply) => {
    const statusCode = failure instanceof Error && 'statusCode' in failure ? failure.statusCode : undefined;
    const status = typeof statusCode === 'number' && Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 500
      ? statusCode : 500;
    return reply.code(status).send(error(
      status === 500 ? 'INTERNAL_ERROR' : 'INVALID_REQUEST',
      status === 500 ? 'Something went wrong.' : 'Check the request and try again.',
      request.id,
    ));
  });

  return app;
}
