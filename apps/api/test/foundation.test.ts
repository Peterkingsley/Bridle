import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';

test('local mock and sandbox use mock adapters without credentials', async () => {
  for (const env of ['mock', 'sandbox']) {
    const app = createApp(readConfig({ BRIDLE_ENV: env }));
    try {
      const health = await app.inject('/health');
      assert.equal(health.statusCode, 200);
      assert.deepEqual(health.json(), { status: 'ok', environment: env, providerMode: 'mock' });
      const preview = await app.inject('/v1/preview/home');
      assert.equal(preview.statusCode, 200);
      assert.equal(preview.json().dataMode, 'mock');
      assert.equal(preview.headers['cache-control'], 'no-store');
    } finally {
      await app.close();
    }
  }
});

test('startup rejects production, live adapters and cross-environment database names', () => {
  assert.throws(() => readConfig({ BRIDLE_ENV: 'production' }), /Production startup/);
  assert.throws(() => readConfig({ BRIDLE_ENV: 'sandbox', BRIDLE_PROVIDER_MODE: 'live' }), /Only mock/);
  assert.throws(() => readConfig({ BRIDLE_ENV: 'sandbox', BRIDLE_DATABASE_URL: 'postgres://local/bridle_mock' }), /bridle_sandbox/);
  assert.equal(readConfig({ BRIDLE_DATABASE_URL: 'postgres://local/bridle_mock' }).environment, 'mock');
});

test('protected session rejects untrusted headers and returns a stable error envelope', async () => {
  const app = createApp(readConfig({}));
  try {
    const response = await app.inject({ url: '/v1/session', headers: { authorization: 'Bearer demo', 'x-user-id': 'test' } });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.code, 'AUTHENTICATION_REQUIRED');
    assert.equal(typeof response.json().error.requestId, 'string');
    assert.equal((await app.inject('/missing')).json().error.code, 'NOT_FOUND');
  } finally {
    await app.close();
  }
});
