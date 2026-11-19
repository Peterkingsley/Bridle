import { AccountError } from './session-client';
import type { AppleCredential } from './apple-flow';

export async function nativeAppleCredential(request:{nonce:string;state:string}):Promise<AppleCredential|null>{
  try{
    const Apple=await import('expo-apple-authentication');
    if(!await Apple.isAvailableAsync())throw new Error('Apple authentication unavailable');
    const result=await Apple.signInAsync({nonce:request.nonce,state:request.state,
      requestedScopes:[Apple.AppleAuthenticationScope.FULL_NAME,Apple.AppleAuthenticationScope.EMAIL]});
    if(result.state!==request.state||!result.identityToken||!result.authorizationCode)throw new Error('Missing Apple credentials');
    const Crypto=await import('expo-crypto'),SecureStore=await import('expo-secure-store');
    const nameKey='bridle.apple.name.'+await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,result.user);
    const suppliedName=result.fullName?Apple.formatFullName(result.fullName).trim().slice(0,100):'';
    // Apple returns the name once. Keep just that display value for a network retry, never credentials.
    if(suppliedName)await SecureStore.setItemAsync(nameKey,suppliedName).catch(()=>{});
    const fullName=suppliedName||await SecureStore.getItemAsync(nameKey).catch(()=>null)||undefined;
    return {idToken:result.identityToken,code:result.authorizationCode,state:result.state,fullName,
      clearName:()=>SecureStore.deleteItemAsync(nameKey)};
  }catch(error){
    const code=typeof error==='object'&&error!==null&&'code' in error?String(error.code):'';
    if(code==='ERR_REQUEST_CANCELED')return null;
    throw new AccountError('PROVIDER_UNAVAILABLE','Apple sign-in couldn’t finish. Try again, or use your email and password.');
  }
}
