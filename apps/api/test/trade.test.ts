import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMoney } from '@bridle/domain';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';

const orderId = 'f047c93b-496d-4c55-b4a9-e3eb430551b9';

test('decimal input preserves exact minor units and rejects excess precision', () => {
  const naira = { id: 'fiat:NGN', scale: 2 };
  assert.deepEqual(parseMoney(naira, '9007199254740993.09'), { unit: naira, minorUnits: '900719925474099309' });
  assert.equal(parseMoney(naira, '0.01').minorUnits, '1');
  for (const bad of ['1.001', '1e2', '-1', '1.00\n']) assert.throws(() => parseMoney(naira, bad), RangeError);
});

test('order status is read only and scoped to the authenticated owner and server environment', async () => {
  const projection = { id: orderId, side: 'buy', status: 'awaiting_fiat', revision: 1, updatedAt: '2026-11-11T00:00:00.000Z' } as const;
  const app = createApp(readConfig({ BRIDLE_ENV: 'sandbox' }), {
    sessions: { async resolve(request) {
      if (request.headers.authorization === 'Bearer test-owner') return { userId: 'owner', sessionId: '1' };
      if (request.headers.authorization === 'Bearer test-other') return { userId: 'other', sessionId: '2' };
      return null;
    } },
    orders: { async findForOwner(environment, userId, id) {
      assert.equal(environment, 'sandbox');
      assert.equal(id, orderId);
      return userId === 'owner' ? { ...projection, correlationId: 'internal' } : null;
    } },
  });
  const url = '/v1/orders/' + orderId;
  const owner = { authorization: 'Bearer test-owner' };
  try {
    assert.equal((await app.inject({ url, headers: { 'x-user-id': 'owner' } })).statusCode, 401);
    assert.equal((await app.inject({ url, headers: { authorization: 'Bearer test-other', 'x-user-id': 'owner' } })).statusCode, 404);
    assert.equal((await app.inject({ url: '/v1/orders/invalid', headers: owner })).statusCode, 400);
    assert.equal((await app.inject({ method: 'PATCH', url, headers: owner, payload: { status: 'completed' } })).statusCode, 404);
    const response = await app.inject({ url: url + '?status=completed', headers: owner });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.deepEqual(response.json(), projection);
  } finally {
    await app.close();
  }
});
