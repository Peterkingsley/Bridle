import { useCallback,useContext,useEffect,useRef,useState } from 'react';
import { ActivityIndicator,View } from 'react-native';
import { Image } from 'expo-image';
import type { VerificationSummary } from '@bridle/domain';
import { ThemeContext,useTheme } from '../theme';
import { Button,Label,Surface } from '../ui/core';
import { AuthHeading,AuthPage } from '../auth/AuthPage';
import { startVerification,verificationAction,verificationStatus } from './api';
import shieldDark from '../../assets/auth/shield-dark.svg';
import shieldLight from '../../assets/auth/shield-light.svg';
import idDark from '../../assets/auth/id-dark.svg';
import idLight from '../../assets/auth/id-light.svg';

const stateCopy={
  unverified:['Verification not started','Start your identity check when verification is available.'],
  started:['Continue verification','Your verification session is ready. Continue or return to Home.'],
  pending:['Verification pending','Your identity check is pending. You can leave this screen and check back later.'],
  verified:['Identity verified','Your identity check is complete.'],
  needs_action:['Action needed','Your check needs another attempt. Start again when you’re ready.'],
  rejected:['Verification not approved','Your account needs a review before you can continue.'],
  unavailable:['Verification unavailable','Identity verification is temporarily unavailable. Please try again later.'],
} as const;

export function VerificationFlow({back,onTheme,onSummary}:{back:()=>void;onTheme:()=>void;onSummary?:(value:VerificationSummary)=>void}){
  const theme=useTheme(),mode=useContext(ThemeContext);
  const [data,setData]=useState<VerificationSummary>(),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const alive=useRef(true),running=useRef(false),notify=useRef(onSummary);notify.current=onSummary;
  const refresh=useCallback(async(signal?:AbortSignal)=>{
    try{
      const value=await verificationStatus(signal);
      if(!alive.current||signal?.aborted)return;
      setData(value);setError('');notify.current?.(value);
    }catch(failure){if(alive.current&&!signal?.aborted)setError(failure instanceof Error?failure.message:'Couldn’t load verification. Please try again.');}
    finally{if(alive.current&&!signal?.aborted)setLoading(false);}
  },[]);
  useEffect(()=>{alive.current=true;const controller=new AbortController();void refresh(controller.signal);return()=>{alive.current=false;controller.abort();};},[refresh]);
  async function act(action:'start'|'resume'|'submit'|'cancel'|'refresh'){
    if(running.current)return;running.current=true;setBusy(true);setError('');
    try{
      const value=action==='refresh'?await verificationStatus():action==='start'?await startVerification():
        data?.session?await verificationAction(data.session.id,action):await verificationStatus();
      if(alive.current){setData(value);notify.current?.(value);}
    }catch(failure){if(alive.current)setError(failure instanceof Error?failure.message:'Couldn’t update verification. Please try again.');}
    finally{running.current=false;if(alive.current)setBusy(false);}
  }
  return <AuthPage back={back} onTheme={onTheme}>
    <View style={{width:60,height:60,borderRadius:17,backgroundColor:theme.soft,alignItems:'center',justifyContent:'center'}}>
      <Image source={mode==='dark'?shieldDark:shieldLight} style={{width:31,height:31}}/>
    </View>
    <AuthHeading title="Verify your identity" copy="Get ready to verify your account so you can buy and sell crypto."/>
    <View style={{height:94,borderRadius:17,borderWidth:1,borderColor:theme.line,backgroundColor:theme.panel,padding:16,flexDirection:'row',alignItems:'center',gap:12}}>
      <View style={{width:40,height:40,borderRadius:12,backgroundColor:theme.soft,alignItems:'center',justifyContent:'center'}}>
        <Image source={mode==='dark'?idDark:idLight} style={{width:21,height:21}}/>
      </View>
      <View style={{flex:1,gap:6}}><Label weight="bold">Have your ID ready</Label><Label tone="muted" style={{fontSize:13,lineHeight:16}}>You’ll use it in the identity check.</Label></View>
    </View>
    <Button label="Back to Home" secondary onPress={back}/>
    {loading?<View accessibilityLabel="Loading verification" accessibilityState={{busy:true}}><ActivityIndicator color={theme.accent}/></View>:null}
    {!!error&&<Surface><Label accessibilityRole="alert">{error}</Label><Button label="Retry status" secondary loading={busy} onPress={()=>void act('refresh')}/></Surface>}
    {data&&<Surface>
      {data.mode==='mock'&&<Label weight="bold" tone="tintInk" size="small">Test verification · No real IDs</Label>}
      <Label weight="bold" accessibilityRole="header">{stateCopy[data.state][0]}</Label>
      <Label tone="muted" style={{lineHeight:22}}>{stateCopy[data.state][1]}</Label>
      {data.startRestriction&&<Label tone="muted" accessibilityLiveRegion="polite">{data.startRestriction.reason==='submission_limit'?'You’ve reached the verification submission limit.':'Please wait before starting another check.'} You can try again after {new Date(data.startRestriction.retryAt).toLocaleString()}. Refresh your status then.</Label>}
      {data.state==='verified'&&!data.eligibility.allowed&&<Label tone="muted">Trading is not available for this account yet.</Label>}
      {data.canStart&&<Button label={data.state==='needs_action'?'Restart test verification':'Start test verification'} loading={busy} onPress={()=>void act('start')}/>}
      {data.state==='started'&&data.mode==='mock'&&<>
        <Button label="Resume test verification" secondary loading={busy} onPress={()=>void act('resume')}/>
        <Button label="Submit test check" loading={busy} onPress={()=>void act('submit')}/>
        <Button label="Cancel verification" secondary disabled={busy} onPress={()=>void act('cancel')}/>
      </>}
      <Button label="Refresh status" secondary loading={busy} onPress={()=>void act('refresh')}/>
    </Surface>}
  </AuthPage>;
}
