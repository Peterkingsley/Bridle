import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bootstrapEntry, entryBack, finishOnboarding, onboardingKey, restoreApiSession, type EntryStorage } from '../src/onboarding/flow';

function storage(saved: string | null = null): EntryStorage {
  return {
    async getItem(key) { assert.equal(key, onboardingKey); return saved; },
    async setItem(key, value) { assert.equal(key, onboardingKey); saved = value; },
  };
}
const signal = () => new AbortController().signal;

test('first install, completed onboarding and a new install have independent signed-out destinations', async () => {
  const first = storage();
  assert.equal((await bootstrapEntry(first, async () => 'signed-out', signal())).route, 'launch');
  await finishOnboarding(first);
  assert.equal((await bootstrapEntry(first, async () => 'signed-out', signal())).route, 'logIn');
  assert.equal((await bootstrapEntry(storage(), async () => 'signed-out', signal())).route, 'launch');
});

test('the onboarding flag cannot grant access and a validated session restores Home', async () => {
  for (const saved of [null, '1', 'malformed']) {
    assert.equal((await bootstrapEntry(storage(saved), async () => 'authenticated', signal())).route, 'home');
  }
  assert.equal((await bootstrapEntry(storage('1'), async () => 'signed-out', signal())).route, 'logIn');
});

test('startup waits for session bootstrap before choosing Home', async () => {
  let resolveSession: (value: 'authenticated') => void = () => {};
  const pending = new Promise<'authenticated'>(resolve => { resolveSession = resolve; });
  let settled = false;
  const result = bootstrapEntry(storage('1'), () => pending, signal()).then(result => { settled = true; return result; });
  await Promise.resolve();
  assert.equal(settled, false);
  resolveSession('authenticated');
  assert.equal((await result).route, 'home');
});

test('offline startup chooses a signed-out destination and retains completion', async () => {
  for (const [saved, expected] of [[null, 'launch'], ['1', 'logIn']] as const) {
    const result = await bootstrapEntry(storage(saved), async () => { throw new Error('Offline'); }, signal());
    assert.equal(result.route, expected);
    assert.equal(result.session, 'unavailable');
  }
});

test('stalled startup aborts its request so a retry can start', async () => {
  let requestSignal: AbortSignal | undefined;
  await assert.rejects(bootstrapEntry(storage(), current => {
    requestSignal = current;
    return new Promise(() => {});
  }, signal(), 5), /timed out/);
  assert.equal(requestSignal?.aborted, true);
});

test('a failed progress write can be retried without changing its key', async () => {
  const memory = storage();
  await assert.rejects(finishOnboarding({
    ...memory, async setItem() { throw new Error('Disk full'); },
  }), /Disk full/);
  assert.equal((await bootstrapEntry(memory, async () => 'signed-out', signal())).route, 'launch');
  await finishOnboarding(memory);
  assert.equal(await memory.getItem(onboardingKey), '1');
});

test('back navigation returns through slides and account entry routes', () => {
  assert.deepEqual(entryBack('welcome', 2), { route: 'welcome', slide: 1 });
  assert.deepEqual(entryBack('welcome', 0), { route: 'launch', slide: 0 });
  assert.deepEqual(entryBack('signUp', 0), { route: 'welcome', slide: 2 });
  assert.deepEqual(entryBack('logIn', 0), { route: 'welcome', slide: 2 });
  assert.deepEqual(entryBack('recovery', 0), { route: 'logIn', slide: 0 });
  assert.equal(entryBack('home', 0), null);
});

test('session restoration validates the server response', async () => {
  const oldUrl = process.env.EXPO_PUBLIC_BRIDLE_API_URL;
  const originalFetch = globalThis.fetch;
  process.env.EXPO_PUBLIC_BRIDLE_API_URL = 'https://sandbox.example.test/';
  try {
    for (const [status, body, expected] of [
      [401, {}, 'signed-out'], [503, {}, 'unavailable'], [200, {}, 'unavailable'],
      [200, { userId: '' }, 'unavailable'], [200, { userId: 'owner' }, 'authenticated'],
    ] as const) {
      globalThis.fetch = async (url, options) => {
        assert.equal(url, 'https://sandbox.example.test/v1/session');
        assert.equal(options?.credentials, 'include');
        return new Response(JSON.stringify(body), { status });
      };
      assert.equal(await restoreApiSession(signal()), expected);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (oldUrl === undefined) delete process.env.EXPO_PUBLIC_BRIDLE_API_URL;
    else process.env.EXPO_PUBLIC_BRIDLE_API_URL = oldUrl;
  }
});
