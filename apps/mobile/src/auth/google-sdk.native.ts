import { googleSandbox } from './google-config';
import { AccountError } from './session-client';

export async function nativeGoogleToken(nonce:string):Promise<string|null>{
  try{
    // Lazy import keeps Expo Go/older installed binaries from crashing at launch.
    const {GoogleOneTapSignIn}=await import('react-native-nitro-google-signin');
    GoogleOneTapSignIn.configure({webClientId:googleSandbox.webClientId,iosClientId:googleSandbox.iosClientId,
      nonce,offlineAccess:false,autoSelectOnSignIn:false});
    await GoogleOneTapSignIn.checkPlayServices(true);
    // Interactive path binds a fresh token to this server nonce, including on iOS.
    const result=await GoogleOneTapSignIn.presentExplicitSignIn();
    if(result.type==='cancelled')return null;
    if(result.type!=='success'||!result.data?.idToken)throw new Error('Google did not return a token');
    return result.data.idToken;
  }catch(error){
    const code=typeof error==='object'&&error!==null&&'code' in error?String(error.code):'';
    if(code==='SIGN_IN_CANCELLED'||code==='ERR_CANCELED')return null;
    if(code==='PLAY_SERVICES_NOT_AVAILABLE')throw new AccountError('PROVIDER_UNAVAILABLE','Google Play Services needs an update before you can sign in.');
    throw new AccountError('PROVIDER_UNAVAILABLE','Google sign-in couldn’t open. Check your connection and use the latest Bridle development build, then try again.');
  }
}
