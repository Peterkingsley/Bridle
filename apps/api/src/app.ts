import Fastify from 'fastify';
import type { ApiError, ErrorCode } from '@bridle/domain';
import type { Config } from './config.js';
import { noSession, type SessionResolver } from './auth/session.js';
import type { OrderReader } from './db/orders.js';
import { createMockHomeProvider, type HomePreviewProvider } from './providers/home.js';

export function createApp(
  config: Config,
  dependencies: { sessions?: SessionResolver; home?: HomePreviewProvider; orders?: OrderReader } = {},
) {
  const app = Fastify({ logger: false });
  const home = dependencies.home ?? createMockHomeProvider();
  const sessions = dependencies.sessions ?? noSession;

  const error = (code: ErrorCode, message: string, requestId: string): ApiError => ({
    error: { code, message, requestId },
  });

  app.get('/health', () => ({ status: 'ok', environment: config.environment, providerMode: home.mode }));
  app.get('/v1/preview/home', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return home.getHome();
  });
  app.get('/v1/session', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const session = await sessions.resolve(request);
    if (!session) return reply.code(401).send(error('AUTHENTICATION_REQUIRED', 'Sign in to continue.', request.id));
    return { userId: session.userId };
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
