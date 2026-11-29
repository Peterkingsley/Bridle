import type { AccountProfile } from '@bridle/domain';

export const onboardingKey = 'bridle.onboarding.completed';
export type EntryRoute = 'launch' | 'welcome' | 'signUp' | 'logIn' | 'recovery' | 'home';
export type SessionState = 'authenticated' | 'signed-out' | 'unavailable';
export type RestoreSession = (signal: AbortSignal) => Promise<SessionState | { state: SessionState; account?: AccountProfile }>;
const defaultApiBaseUrl='https://bridle-api-sandbox.onrender.com';

export interface EntryStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export async function restoreApiSession(signal: AbortSignal, token?: string | null): Promise<SessionState> {
  const baseUrl = process.env.EXPO_PUBLIC_BRIDLE_API_URL || defaultApiBaseUrl;
  if (!baseUrl) return 'signed-out';
  const response = await fetch(baseUrl.replace(/\/$/, '') + '/v1/session', {
    credentials: 'include', signal, headers: { Accept:'application/json',...(token ? { Authorization:'Bearer ' + token } : {}) },
  });
  if (response.status === 401) return 'signed-out';
  if (!response.ok) return 'unavailable';
  const body: unknown = await response.json();
  return typeof body === 'object' && body !== null && 'userId' in body
    && typeof body.userId === 'string' && body.userId.length > 0 ? 'authenticated' : 'unavailable';
}

export async function bootstrapEntry(
  storage: EntryStorage,
  restoreSession: RestoreSession,
  signal: AbortSignal,
  timeoutMs = 4000,
): Promise<{ route: EntryRoute; session: SessionState; account?: AccountProfile }> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Startup timed out.'));
      }, timeoutMs);
    });
    const read = Promise.all([
      storage.getItem(onboardingKey),
      Promise.resolve().then(() => restoreSession(controller.signal)).catch((): SessionState => 'unavailable'),
    ]);
    const [saved, result] = await Promise.race([read, deadline]);
    const session = typeof result === 'string' ? result : result.state;
    const account = typeof result === 'string' ? undefined : result.account;
    return { session,account,route: session === 'authenticated' ? 'home' : saved === '1' ? 'logIn' : 'launch' };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

export async function finishOnboarding(storage: EntryStorage): Promise<void> {
  await storage.setItem(onboardingKey, '1');
}

export function entryBack(route: EntryRoute, slide: number): { route: EntryRoute; slide: number } | null {
  if (route === 'welcome') return slide > 0 ? { route, slide: slide - 1 } : { route: 'launch', slide: 0 };
  if (route === 'signUp' || route === 'logIn') return { route: 'welcome', slide: 2 };
  if (route === 'recovery') return { route: 'logIn', slide };
  return null;
}
