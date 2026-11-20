import { useEffect,useState,type ReactNode } from 'react';
import { ActivityIndicator,View } from 'react-native';
import { Button,Label } from '../ui/core';
import { useTheme } from '../theme';
import { tradeEligibility } from './api';

export function TradeGate({children,back,verify,existingOrder}:{children:ReactNode;back:()=>void;verify:()=>void;existingOrder?:()=>Promise<boolean>}){
  const theme=useTheme(),[allowed,setAllowed]=useState(false),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();setAllowed(false);setError('');
    void (async()=>{if(existingOrder){try{if(await existingOrder())return {allowed:true};}catch{/* New activity still checks current eligibility. */}}return tradeEligibility('quote_acceptance',controller.signal);})().then(result=>{
      if(controller.signal.aborted)return;
      if(result.allowed===true)setAllowed(true);else verify();
    }).catch(failure=>{if(!controller.signal.aborted)setError(failure instanceof Error?failure.message:'Couldn’t check trading access. Please try again.');});
    return()=>controller.abort();
  },[attempt,verify,existingOrder]);
  if(allowed)return children;
  return <View style={{padding:24,gap:20}}>
    {error?<><Label accessibilityRole="alert">{error}</Label><Button label="Retry trading access" onPress={()=>setAttempt(value=>value+1)}/></>:
      <><ActivityIndicator color={theme.accent}/><Label>Checking trading access…</Label></>}
    <Button label="Back to Home" secondary onPress={back}/>
  </View>;
}
