import { useCallback,useEffect,useRef,useState } from 'react';
import { ActivityIndicator,Pressable,View } from 'react-native';
import { loginValidation,resetPasswordValidation,type AuthenticatedAccount,type PendingSignup } from '@bridle/domain';
import { AccountField,AccountProviders } from '../onboarding/AccessEntry';
import { Button,Label } from '../ui/core';
import { useTheme } from '../theme';
import { AuthSubmit } from './SignupFlow';
import { AuthHeading,AuthPage,CodeEntry,LoginError } from './AuthPage';
import { AccountError,cancelAccess,login,resendAccess,resetPassword,resumeAccess,signInWithProvider,startRecovery,verifyLogin,verifyReset } from './api';
import { loadPendingAccess,savePendingAccess } from './vault';

export function AccessFlow({purpose,onAuthenticated,onNavigate,onExit,onTheme,bindBack}:{
  purpose:'login'|'recovery';onAuthenticated:(account:AuthenticatedAccount)=>void;
  onNavigate:(route:'logIn'|'signUp'|'recovery')=>void;onExit:()=>void;onTheme:()=>void;bindBack:(handler:(()=>void)|null)=>void;
}) {
  const theme=useTheme();
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
  const [fields,setFields]=useState<Partial<Record<'email'|'password'|'confirmation',string>>>({});
  const [stage,setStage]=useState<'form'|'code'|'password'|'done'>('form');
  const [pending,setPending]=useState<PendingSignup|null>(null),[code,setCode]=useState(''),[resetToken,setResetToken]=useState('');
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[resent,setResent]=useState(false),[closed,setClosed]=useState(false);
  const [now,setNow]=useState(Date.now()),[retryAt,setRetryAt]=useState(0);
  const running=useRef(false);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{
    let active=true;
    void(async()=>{
      const saved=await loadPendingAccess();if(!active||saved?.purpose!==purpose)return;
      setPending(saved.pending);setStage('code');
      try{const metadata=await resumeAccess(purpose,saved.pending.challengeToken);if(active)setPending({...saved.pending,...metadata});}
      catch(failure){if(!active)return;if(failure instanceof AccountError&&failure.code==='CHALLENGE_CLOSED'){await savePendingAccess(null);setPending(null);setStage('form');}setError(failure instanceof Error?failure.message:'Please try again.');}
    })().catch(()=>{if(active)setError('We couldn’t restore your verification. Please try again.');}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[purpose]);
  const leave=useCallback(async(destination?:'logIn'|'signUp'|'recovery')=>{
    if(running.current||loading)return;running.current=true;setBusy(true);setError('');
    try{
      if(pending&&stage!=='done')await cancelAccess(purpose,pending.challengeToken);
      setPending(null);setCode('');setResetToken('');setPassword('');setConfirmation('');setClosed(false);setResent(false);setFields({});
      if(destination)onNavigate(destination);
      else if(stage==='code'||stage==='password')setStage('form');
      else if(purpose==='recovery')onNavigate('logIn');else onExit();
    }catch(failure){setError(failure instanceof Error?failure.message:'Please try again.');}
    finally{running.current=false;setBusy(false);}
  },[loading,pending,purpose,stage,onNavigate,onExit]);
  useEffect(()=>{bindBack(()=>{void leave();});return()=>bindBack(null);},[bindBack,leave]);
  async function action(kind:'submit'|'verify'|'resend'|'reset'|'google'|'apple') {
    if(running.current)return;
    if(kind==='submit'){
      const invalid=loginValidation({email,password:purpose==='recovery'?'present':password});setFields(invalid);if(Object.keys(invalid).length)return;
    }
    if(kind==='reset'){const invalid=resetPasswordValidation(password,confirmation);setFields(invalid);if(Object.keys(invalid).length)return;}
    running.current=true;setBusy(true);setError('');
    try{
      if(kind==='google'||kind==='apple'){
        const result=await signInWithProvider(kind,'login');
        if(result?.kind==='authenticated')onAuthenticated(result.account);
        else if(result?.kind==='email_code'){setPending(result.pending);setStage('code');setCode('');setNow(Date.now());setClosed(false);setResent(false);}
      }
      else if(kind==='submit'){
        if(purpose==='recovery'){setPending(await startRecovery(email));setStage('code');setPassword('');}
        else{const result=await login(email,password);setPassword('');if(result.kind==='authenticated')onAuthenticated(result.account);else{setPending(result.pending);setStage('code');}}
        setCode('');setNow(Date.now());setClosed(false);setResent(false);
      }else if(kind==='resend'&&pending){setPending(await resendAccess(purpose,pending));setCode('');setResent(true);setNow(Date.now());}
      else if(kind==='verify'&&pending){
        if(purpose==='login')onAuthenticated(await verifyLogin(pending.challengeToken,code));
        else{setResetToken(await verifyReset(pending.challengeToken,code));setCode('');setPassword('');setFields({});setStage('password');}
      }else if(kind==='reset'){
        await resetPassword(resetToken,password);setResetToken('');setPassword('');setConfirmation('');setPending(null);setStage('done');
      }
    }catch(failure){
      setError(failure instanceof Error?failure.message:'Something went wrong. Try again in a moment.');
      if(failure instanceof AccountError){
        if(failure.code==='CHALLENGE_CLOSED')setClosed(true);
        if(failure.code==='EXPIRED_CODE'&&pending)setPending({...pending,expiresAt:new Date(0).toISOString()});
        if(failure.code==='TOO_MANY_ATTEMPTS'&&pending)setPending({...pending,attemptsRemaining:0});
        if((failure.code==='RESEND_COOLDOWN'||failure.code==='RATE_LIMITED')&&failure.retryAfter){
          if(pending)setPending({...pending,resendAt:new Date(Date.now()+failure.retryAfter*1000).toISOString()});else setRetryAt(Date.now()+failure.retryAfter*1000);
        }
      }
    }finally{running.current=false;setBusy(false);}
  }
  const cooldown=pending?Math.max(0,Math.ceil((Date.parse(pending.resendAt)-now)/1000)):0;
  const expired=pending?now>=Date.parse(pending.expiresAt):false;
  const requestNew=expired||pending?.attemptsRemaining===0;
  return <AuthPage back={()=>void leave()} onTheme={onTheme} disabled={busy||loading} spacing={purpose==='login'&&stage==='form'?16:23}>
    {loading?<ActivityIndicator color={theme.accent} accessibilityLabel="Restoring account access"/>:stage==='form'?<>
      <AuthHeading title={purpose==='login'?'Log in to Bridle':'Forgot password?'}
        copy={purpose==='login'?'Welcome back. Enter your details to continue.':'Enter your email address and we’ll send you a reset code.'}
        icon={purpose==='recovery'?'key':undefined}/>
      {!!error&&purpose==='login'&&<LoginError message={error}/>}
      <View style={{gap:13}}>
        <AccountField label="Email address" placeholder="Enter your email address" email value={email} onChange={setEmail} error={fields.email} disabled={busy}/>
        {purpose==='login'&&<AccountField label="Password" placeholder="Enter your password" password value={password} onChange={setPassword} error={fields.password} disabled={busy}/>}
        {purpose==='login'&&<Pressable accessibilityRole="button" accessibilityLabel="Forgot password?" onPress={()=>void leave('recovery')} disabled={busy}
          style={{minHeight:42,justifyContent:'center',alignItems:'flex-end'}}><Label tone="tintInk" weight="medium" style={{fontSize:14}}>Forgot password?</Label></Pressable>}
      </View>
      {!!error&&purpose==='recovery'&&<Label tone="error" accessibilityRole="alert">{error}</Label>}
      <AuthSubmit label={purpose==='login'?'Log in':'Send reset code'} busy={busy} disabled={now<retryAt} onPress={()=>void action('submit')}/>
      {purpose==='recovery'&&<Label tone="muted" size="small">If you sign in with Google or Apple, use that option to log in.</Label>}
      {purpose==='login'&&<>
        <AccountProviders signup={false} disabled={busy} onPress={provider=>void action(provider)}/>
        <Pressable accessibilityRole="button" accessibilityLabel="New to Bridle? Sign up" disabled={busy} onPress={()=>void leave('signUp')}
          style={{minHeight:38,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5}}>
          <Label tone="muted" style={{fontSize:14}}>New to Bridle?</Label><Label tone="tintInk" weight="bold" style={{fontSize:14}}>Sign up</Label>
        </Pressable>
      </>}
    </>:stage==='code'&&pending?<>
      <AuthHeading title={purpose==='recovery'?'Check your email':'Verify your email'} icon="mail"
        copy={resent?'We sent a new 6-digit code to your email address.':'Enter the 6-digit code sent to your email address.'}/>
      <Label weight="medium">{pending.emailMasked}</Label>
      <CodeEntry label={purpose==='recovery'?'Reset code':'Email code'} value={code} onChange={setCode} error={!!error} disabled={busy||closed}/>
      {(!!error||expired)&&<Label tone="error" accessibilityRole="alert">{error||'This code has expired. Request a new one to continue.'}</Label>}
      {resent&&<Label tone="muted" size="small" accessibilityLiveRegion="polite">Use the most recent code.</Label>}
      {!closed&&<AuthSubmit label={requestNew?'Resend code':'Verify code'} busy={busy} disabled={requestNew?cooldown>0:code.length!==6} onPress={()=>void action(requestNew?'resend':'verify')}/>}
      {!closed&&!requestNew&&<Button label={cooldown>0?'Resend code in '+cooldown+'s':'Resend code'} secondary disabled={busy||cooldown>0} onPress={()=>void action('resend')}/>}
      <Button label={purpose==='recovery'?'Change email':'Back to log in'} secondary disabled={busy} onPress={()=>void leave()}/>
    </>:stage==='password'?<>
      <AuthHeading title="Create a new password" copy="Choose a new password for your Bridle account." icon="lock"/>
      <AccountField label="New password" placeholder="Enter your new password" password newPassword value={password} onChange={setPassword} error={fields.password} disabled={busy}/>
      <AccountField label="Confirm password" placeholder="Re-enter your new password" password newPassword value={confirmation} onChange={setConfirmation} error={fields.confirmation} disabled={busy}/>
      <Label tone="muted" size="small">Use at least 8 characters.</Label>
      {!!error&&<Label tone="error" accessibilityRole="alert">{error}</Label>}
      {closed?<Button label="Request new code" onPress={()=>void leave()}/>:<AuthSubmit label="Reset password" busy={busy} onPress={()=>void action('reset')}/>}
    </>:<>
      <AuthHeading title="Password reset" copy="Your password has been updated. You can now log in with your new password." icon="tick"/>
      <AuthSubmit label="Back to log in" busy={false} onPress={()=>void leave('logIn')}/>
    </>}
  </AuthPage>;
}
