import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { signupValidation, type PendingSignup, type SignupInput, type AuthenticatedAccount } from '@bridle/domain';
import { ThemeContext, font, useTheme } from '../theme';
import { Button, Label } from '../ui/core';
import { AccountField, AccountProviders } from '../onboarding/AccessEntry';
import { AccountError, cancelSignup, resendSignup, resumeSignup, signInWithProvider, startSignup, verifySignup } from './api';
import { loadPendingSignup, savePendingSignup } from './vault';
import mailDark from '../../assets/auth/mail-dark.svg';
import mailLight from '../../assets/auth/mail-light.svg';
import backDark from '../../assets/auth/back-dark.svg';
import backLight from '../../assets/auth/back-light.svg';
import sunDark from '../../assets/auth/sun-dark.svg';
import moonLight from '../../assets/auth/moon-light.svg';

export function SignupFlow({ onVerified, onExit, onLogin, bindBack, onTheme }: {
  onVerified:(account:AuthenticatedAccount)=>void; onExit:()=>void; onLogin:()=>void;
  bindBack:(handler:(()=>void)|null)=>void; onTheme:()=>void;
}) {
  const theme = useTheme();
  const mode = useContext(ThemeContext);
  const [input,setInput] = useState<SignupInput>({ fullName:'',email:'',password:'' });
  const [fields,setFields] = useState<ReturnType<typeof signupValidation>>({});
  const [pending,setPending] = useState<PendingSignup|null>(null);
  const [code,setCode] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [resent,setResent] = useState(false);
  const [closed,setClosed] = useState(false);
  const [now,setNow] = useState(Date.now());
  const running = useRef(false);
  const codeInput = useRef<TextInput>(null);
  useEffect(() => {
    let active = true;
    void (async () => {
      const saved = await loadPendingSignup();
      if (!active || !saved) return;
      setPending(saved);
      try {
        const metadata = await resumeSignup(saved.challengeToken);
        if (active) setPending({ ...saved,...metadata });
      } catch (failure) {
        if (!active) return;
        if (failure instanceof AccountError && failure.code === 'CHALLENGE_CLOSED') {
          await savePendingSignup(null);
          setPending(null);
        }
        setError(failure instanceof Error ? failure.message : 'Please try again.');
      }
    })().catch(() => {
      if (active) setError('We couldn’t restore your verification. Please try again.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  },[]);
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(()=>setNow(Date.now()),1000);
    return () => clearInterval(timer);
  },[pending]);

  const leave = useCallback(async (login = false) => {
    if (running.current || loading) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      if (pending) await cancelSignup(pending.challengeToken);
      setPending(null);
      setCode('');
      if (login) onLogin();
      else if (pending) { setClosed(false); setResent(false); }
      else onExit();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Please try again.'); }
    finally { running.current=false; setBusy(false); }
  },[loading,pending,onExit,onLogin]);
  useEffect(() => {
    bindBack(()=>{ void leave(); });
    return () => bindBack(null);
  },[bindBack,leave]);

  const action = async (kind:'start'|'verify'|'resend') => {
    if (running.current) return;
    if (kind === 'start') {
      const errors = signupValidation(input);
      setFields(errors);
      if (Object.keys(errors).length) return;
    }
    running.current=true;
    setBusy(true);
    setError('');
    try {
      if (kind === 'start') {
        const challenge = await startSignup(input);
        setPending(challenge);
        setNow(Date.now());
        setInput({ ...input,password:'' });
        setResent(false);
        setClosed(false);
      } else if (pending && kind === 'resend') {
        const metadata = await resendSignup(pending.challengeToken);
        const next = { ...pending,...metadata };
        setPending(next);
        await savePendingSignup(next);
        setCode('');
        setResent(true);
        setNow(Date.now());
      } else if (pending) {
        const account = await verifySignup(pending.challengeToken,code);
        onVerified(account);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Something went wrong. Try again in a moment.');
      if (failure instanceof AccountError) {
        if (failure.code === 'CHALLENGE_CLOSED') setClosed(true);
        if (failure.code === 'EXPIRED_CODE' && pending) setPending({ ...pending,expiresAt:new Date(0).toISOString() });
        if (failure.code === 'TOO_MANY_ATTEMPTS' && pending) setPending({ ...pending,attemptsRemaining:0 });
        if ((failure.code === 'RESEND_COOLDOWN' || failure.code === 'RATE_LIMITED') && pending && failure.retryAfter) {
          setPending({ ...pending,resendAt:new Date(Date.now()+failure.retryAfter*1000).toISOString() });
        }
      }
    } finally { running.current=false; setBusy(false); }
  };
  const cooldown = pending ? Math.max(0,Math.ceil((Date.parse(pending.resendAt)-now)/1000)) : 0;
  const expired = pending ? now >= Date.parse(pending.expiresAt) : false;
  const requestNew = expired || pending?.attemptsRemaining === 0;
  return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={pending ? 'Back to sign up' : 'Back'} onPress={()=>void leave()} disabled={busy||loading}
          style={[styles.iconButton,{ backgroundColor:theme.panel,borderColor:theme.line }]}>
          <Image source={mode==='dark'?backDark:backLight} style={{ width:22,height:22 }} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={mode==='dark'?'Light Mode':'Dark Mode'} onPress={onTheme} style={styles.iconButton}>
          <Image source={mode==='dark'?sunDark:moonLight} style={{ width:13,height:13 }} />
        </Pressable>
      </View>
      {loading ? <ActivityIndicator color={theme.accent} accessibilityLabel="Restoring verification" /> : pending ? <>
        <View style={[styles.mail,{ backgroundColor:theme.soft }]}><Image source={mode==='dark'?mailDark:mailLight} style={{ width:31,height:31 }} /></View>
        <Label accessibilityRole="header" weight="bold" style={styles.title}>Verify your email</Label>
        <Label tone="muted" style={styles.copy}>{resent ? 'We sent a new 6-digit code to your email address.' : 'Enter the 6-digit code we sent to your email address.'}</Label>
        <Label weight="medium">{pending.emailMasked}</Label>
        {resent && <Label tone="tintInk" size="small" accessibilityLiveRegion="polite">Use the most recent code.</Label>}
        <View style={styles.codeGroup}>
          <Label size="small" weight="bold">Email code</Label>
          <View style={styles.digits}>
            <View style={styles.digitBoxes} pointerEvents="none" importantForAccessibility="no-hide-descendants">
              {Array.from({length:6},(_,i)=><View key={i} style={[styles.digit,{ backgroundColor:theme.panel,borderColor:error?theme.error:i===Math.min(code.length,5)?theme.tintInk:theme.line }]}>
                <Label style={{ fontSize:20 }} tone={code[i]?'ink':'muted'}>{code[i]??'–'}</Label>
              </View>)}
            </View>
            <TextInput ref={codeInput} accessibilityLabel="Email code" value={code} onChangeText={value=>setCode(value.replace(/\D/g,'').slice(0,6))}
              editable={!busy&&!closed} keyboardType="number-pad" inputMode="numeric" textContentType="oneTimeCode" autoComplete="one-time-code"
              maxLength={20} autoCorrect={false} caretHidden style={styles.codeInput} />
          </View>
        </View>
        {(!!error || expired) && <Label tone="error" accessibilityRole="alert">{error || 'This code has expired. Request a new one to continue.'}</Label>}
        {!closed && <AuthSubmit label={requestNew?'Resend code':'Verify email'} busy={busy}
          disabled={requestNew?cooldown>0:code.length!==6} onPress={()=>void action(requestNew?'resend':'verify')} />}
        {!closed && !requestNew && <Button label={cooldown>0?'Resend code in '+cooldown+'s':'Resend code'} secondary disabled={busy||cooldown>0}
          onPress={()=>void action('resend')} />}
        <Button label="Change email" secondary disabled={busy} onPress={()=>void leave()} />
        <Label tone="muted" size="small">If you already have an account, try logging in.</Label>
        <Button label="Log in" secondary disabled={busy} onPress={()=>void leave(true)} />
      </> : <>
        <Label accessibilityRole="header" weight="bold" style={styles.title}>Create your account</Label>
        <Label tone="muted" style={styles.copy}>Get started with Bridle.</Label>
        <AccountField label="Full name" placeholder="Enter your full name" value={input.fullName} error={fields.fullName} disabled={busy}
          onChange={value=>setInput({...input,fullName:value})} />
        <AccountField label="Email address" placeholder="Enter your email address" email value={input.email} error={fields.email} disabled={busy}
          onChange={value=>setInput({...input,email:value})} />
        <AccountField label="Password" placeholder="Create a password" password newPassword value={input.password} error={fields.password} disabled={busy}
          onChange={value=>setInput({...input,password:value})} />
        <Label tone="muted" size="small">Use at least 8 characters.</Label>
        {!!error && <Label tone="error" accessibilityRole="alert">{error}</Label>}
        <AuthSubmit label="Create account" busy={busy} onPress={()=>void action('start')} />
        <AccountProviders signup disabled={busy} onPress={provider=>{
          if(running.current)return;
          running.current=true;setBusy(true);setError('');
          void signInWithProvider(provider,'signup').then(result=>{
            if(result?.kind==='authenticated')onVerified(result.account);
            else if(result?.kind==='email_code')onLogin();
          }).catch(failure=>setError(failure instanceof Error?failure.message:'Something went wrong. Try again in a moment.'))
            .finally(()=>{running.current=false;setBusy(false);});
        }} />
        <Button label="Already have an account? Log in" secondary disabled={busy} onPress={()=>void leave(true)} />
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

export function AuthSubmit({label,busy,disabled,onPress}:{label:string;busy:boolean;disabled?:boolean;onPress:()=>void}) {
  const theme=useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{busy,disabled:busy||disabled}}
    disabled={busy||disabled} onPress={onPress}>
    <LinearGradient colors={disabled?[theme.quiet,theme.quiet]:[theme.accent,theme.accentEnd]}
      start={{x:0,y:0}} end={{x:1,y:0}} style={styles.submit}>
      {busy?<ActivityIndicator color={theme.onAccent}/>:<Label weight="bold" tone={disabled?'muted':'onAccent'}>{label}</Label>}
    </LinearGradient>
  </Pressable>;
}

const styles=StyleSheet.create({
  flex:{flex:1},page:{width:'100%',maxWidth:400,alignSelf:'center',padding:24,gap:16,paddingBottom:40},
  top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8},
  iconButton:{width:44,height:44,borderRadius:22,borderWidth:1,borderColor:'transparent',alignItems:'center',justifyContent:'center'},
  mail:{width:60,height:60,borderRadius:17,alignItems:'center',justifyContent:'center',marginTop:12,marginBottom:7},
  title:{fontSize:35,lineHeight:40,letterSpacing:-1.15},copy:{lineHeight:22},
  codeGroup:{gap:8,marginTop:7},digits:{height:50},digitBoxes:{flexDirection:'row',justifyContent:'space-between',gap:8},
  digit:{height:50,flex:1,maxWidth:50,borderRadius:12,borderWidth:1,alignItems:'center',justifyContent:'center'},
  codeInput:{...StyleSheet.absoluteFill,color:'transparent',fontFamily:font.medium,fontSize:20,opacity:0.02},
  submit:{minHeight:50,borderRadius:15,alignItems:'center',justifyContent:'center',padding:12},
});
