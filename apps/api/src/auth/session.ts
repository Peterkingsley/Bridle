import type { SessionContext } from '@bridle/domain';
import type { FastifyRequest } from 'fastify';

export interface SessionResolver {
  resolve(request: FastifyRequest): Promise<SessionContext | null>;
}

// Module 04 supplies the real resolver. The foundation denies protected requests.
export const noSession: SessionResolver = {
  async resolve() { return null; },
};
