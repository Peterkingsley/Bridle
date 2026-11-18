import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PendingSignup,SessionCredentials } from '@bridle/domain';

const pendingKey = 'bridle.signup.pending';
const sessionKey = 'bridle.session.token';
const accessKey = 'bridle.auth.pending';
let installing: Promise<void> | undefined;

async function ensureInstallation() {
  if (Platform.OS === 'web') return;
  installing ??= (async () => {
    if (!await AsyncStorage.getItem('bridle.auth.installation')) {
      // iOS Keychain can survive reinstall. Bind credentials to this installation.
      await SecureStore.deleteItemAsync(sessionKey);
      await SecureStore.deleteItemAsync(pendingKey);
      await SecureStore.deleteItemAsync(accessKey);
      await AsyncStorage.setItem('bridle.auth.installation','1');
    }
  })().catch(error => { installing = undefined; throw error; });
  await installing;
}

async function read(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return window.sessionStorage.getItem(key);
  await ensureInstallation();
  return SecureStore.getItemAsync(key);
}

async function write(key: string, value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key,value);
    return;
  }
  await ensureInstallation();
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key,value,{ keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

export async function loadPendingSignup(): Promise<PendingSignup | null> {
  const saved = await read(pendingKey);
  if (!saved) return null;
  try {
    const value = JSON.parse(saved) as PendingSignup;
    if (/^[a-f0-9]{64}$/.test(value.challengeToken) && typeof value.emailMasked === 'string'
        && Number.isFinite(Date.parse(value.expiresAt)) && Number.isFinite(Date.parse(value.resendAt))) return value;
  } catch { /* A corrupt local handle cannot establish a session. */ }
  await write(pendingKey,null);
  return null;
}

export const savePendingSignup = (value: PendingSignup | null) => write(pendingKey,value ? JSON.stringify(value) : null);
export async function loadCredentials():Promise<SessionCredentials|null> {
  if(Platform.OS==='web')return null;
  const saved=await read(sessionKey);if(!saved)return null;
  try {
    const value=JSON.parse(saved) as SessionCredentials;
    if(value.sessionToken&&value.refreshToken&&/^[a-f0-9]{64}$/.test(value.sessionToken)&&/^[a-f0-9]{64}$/.test(value.refreshToken))return value;
  }catch{/* Legacy access-only credentials cannot be renewed. */}
  await write(sessionKey,null);return null;
}
export const loadSessionToken=async()=> (await loadCredentials())?.sessionToken??null;
export const saveCredentials=(value:SessionCredentials)=>Platform.OS==='web'?Promise.resolve():write(sessionKey,JSON.stringify(value));
export const clearCredentials=()=>write(sessionKey,null);
export interface PendingAccess {purpose:'recovery'|'login';pending:PendingSignup;}
export async function loadPendingAccess():Promise<PendingAccess|null> {
  const saved=await read(accessKey);if(!saved)return null;
  try {
    const value=JSON.parse(saved) as PendingAccess;
    if(['recovery','login'].includes(value.purpose)&&/^[a-f0-9]{64}$/.test(value.pending.challengeToken)&&Number.isFinite(Date.parse(value.pending.expiresAt))&&Number.isFinite(Date.parse(value.pending.resendAt)))return value;
  }catch{/* A corrupt local handle never grants access. */}
  await write(accessKey,null);return null;
}
export const savePendingAccess=(value:PendingAccess|null)=>write(accessKey,value?JSON.stringify(value):null);
