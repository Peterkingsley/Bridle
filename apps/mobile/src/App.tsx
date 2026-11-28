import {SellFlow,hasExistingSellOrder} from './sell/SellFlow';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Platform, Pressable, ScrollView,StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Inter_400Regular, Inter_500Medium, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { StatusBar } from 'expo-status-bar';
import type { PreviewTheme, AccountProfile,AppearancePreference,HomeFixtureVariant } from '@bridle/domain';
import { ComponentPreview } from './ComponentPreview';
import { destinations, Home, type Destination,type HomeFocusTarget } from './Home';
import { palettes, ThemeContext } from './theme';
import { Button, IconButton, Label, Surface } from './ui/core';
import { Launch } from './onboarding/Launch';
import { Welcome } from './onboarding/Welcome';
import { AccessFlow } from './auth/AccessFlow';
import { bootstrapEntry, entryBack, finishOnboarding, type EntryRoute, type RestoreSession } from './onboarding/flow';
import { AuthSubmit, SignupFlow } from './auth/SignupFlow';
import { onSessionExpired,restoreAccountSession,signOut } from './auth/api';
import { loadPendingAccess,loadPendingSignup } from './auth/vault';
import { Overlay } from './ui/overlay';
import shieldDark from '../assets/auth/shield-dark.svg';
import shieldLight from '../assets/auth/shield-light.svg';
import { VerificationFlow } from './kyc/VerificationFlow';
import { TradeGate } from './kyc/TradeGate';
import { BankAccountFlow } from './banks/BankAccountFlow';
import { BuyFlow,hasExistingBuyOrder } from './buy/BuyFlow';
import { ReceivedHistory } from './received/ReceivedHistory';
import { Rewards } from './rewards/Rewards';
import { Profile } from './profile/Profile';
import { Security } from './profile/Security';
import {loadProfilePreferences} from './profile/api';
import {Support} from './support/Support';

type Route = EntryRoute | Destination | 'identity' | 'support';
const themeKey = 'bridle.theme';
const preview = process.env.EXPO_PUBLIC_BRIDLE_PREVIEW;
const requestedFixture=process.env.EXPO_PUBLIC_BRIDLE_HOME_FIXTURE;
const homeFixtureVariant:HomeFixtureVariant=requestedFixture==='after_buy'||requestedFixture==='after_sell'||requestedFixture==='new_account'?requestedFixture:'populated';
const featureAvailability:Record<Destination,string>={profile:'Some profile features are currently unavailable.',banks:'Bank accounts are currently unavailable.',
  transactions:'Transaction history is currently unavailable.',rewards:'Rewards and missions are currently unavailable.',buy:'Buying crypto is currently unavailable.',sell:'Selling crypto is currently unavailable.',
  notifications:'Your notification inbox is currently unavailable.',security:'Security controls are coming in Module 16B.'};

export default function App({ restoreSession = restoreAccountSession }: { restoreSession?: RestoreSession }) {
  const [route, setRoute] = useState<Route>('launch');
  const [homeFocus,setHomeFocus]=useState<HomeFocusTarget>();
  const [bankReturn,setBankReturn]=useState<'home'|'profile'|'rewards'>('home');
  const [identityReturn,setIdentityReturn]=useState<'home'|'rewards'>('home');
  const navigateFeature=useCallback((next:Destination,origin?:HomeFocusTarget)=>{if(next==='banks')setBankReturn('home');setHomeFocus(origin);setRoute(next);},[]);
  const openIdentity=useCallback(()=>{setIdentityReturn('home');setRoute('identity');},[]);
  const [slide, setSlide] = useState(0);
  const [theme, setTheme] = useState<PreviewTheme>('dark');
  const [ready, setReady] = useState(false);
  const [startupError, setStartupError] = useState(false);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [completionError, setCompletionError] = useState('');
  const completing = useRef(false);
  const signupBack = useRef<(()=>void)|null>(null);
  const bindSignupBack = useCallback((handler:(()=>void)|null)=>{ signupBack.current=handler; },[]);
  const bankBack=useRef<(()=>void)|null>(null);
  const bindBankBack=useCallback((handler:(()=>void)|null)=>{bankBack.current=handler;},[]);
  const [account,setAccount] = useState<AccountProfile>();
  const [identityPrompt,setIdentityPrompt] = useState(false);
  const [logoutError,setLogoutError] = useState('');
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_700Bold });

  useEffect(() => {
    const controller = new AbortController();
    setReady(false);
    setStartupError(false);
    void AsyncStorage.getItem(themeKey).then(savedTheme => {
      if (!controller.signal.aborted && (savedTheme === 'light' || savedTheme === 'dark')) setTheme(savedTheme);
    }).catch(() => {});
    void bootstrapEntry(AsyncStorage, restoreSession, controller.signal).then(async entry => {
      const pending = entry.session === 'authenticated' ? null : await loadPendingSignup();
      const access = entry.session === 'authenticated' ? null : await loadPendingAccess();
      if (controller.signal.aborted) return;
      setRoute(preview === 'home' ? 'home' : preview==='banks'?'banks' : access ? access.purpose==='recovery'?'recovery':'logIn' : pending ? 'signUp' : entry.route);
      setAccount(entry.account);
      setOffline(entry.session === 'unavailable');
      setReady(true);
    }).catch(() => {
      if (!controller.signal.aborted) setStartupError(true);
    });
    return () => controller.abort();
  }, [attempt, restoreSession]);

  useEffect(()=>onSessionExpired(()=>{setAccount(undefined);setIdentityPrompt(false);setOffline(false);setHomeFocus(undefined);setRoute('logIn');}),[]);
  useEffect(()=>{
    if(!account)return;
    let active=true;
    void loadProfilePreferences().then(preferences=>{
      if(!active||preferences.appearance==='system')return;
      setTheme(preferences.appearance);
    }).catch(()=>{});
    return()=>{active=false;};
  },[account?.userId]);
  useEffect(()=>{
    if(!account)return;
    const controller=new AbortController();let checking=false;
    const check=async()=>{
      if(checking||AppState.currentState==='background')return;checking=true;
      try {
        const result=await restoreSession(controller.signal);if(controller.signal.aborted)return;
        const state=typeof result==='string'?result:result.state;
        if(state!=='authenticated'){setAccount(undefined);setIdentityPrompt(false);setRoute('logIn');setOffline(state==='unavailable');}
        else setOffline(false);
      }finally{checking=false;}
    };
    const timer=setInterval(()=>{void check().catch(()=>setOffline(true));},60000);
    const subscription=AppState.addEventListener('change',state=>{if(state==='active')void check().catch(()=>setOffline(true));});
    return()=>{controller.abort();clearInterval(timer);subscription.remove();};
  },[account,restoreSession]);

  const back = () => {
    if (busy || !ready) return false;
    if (['signUp','logIn','recovery'].includes(route) && signupBack.current) { signupBack.current(); return true; }
    if ((route==='banks'||route==='buy'||route==='sell'||route==='transactions')&&bankBack.current){bankBack.current();return true;}
    if (route === 'identity') { setRoute('home'); return true; }
    if (route === 'support') { setRoute('profile'); return true; }
    if (route in destinations) { setRoute('home'); return true; }
    const previous = entryBack(route as EntryRoute, slide);
    if (!previous) return false;
    setCompletionError('');
    setRoute(previous.route);
    setSlide(previous.slide);
    return true;
  };
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', back);
    return () => listener.remove();
  });

  const switchTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    void AsyncStorage.setItem(themeKey, next).catch(() => {});
  };
  const applyAppearance=(appearance:AppearancePreference)=>{
    if(appearance==='system')return;
    setTheme(appearance);
    void AsyncStorage.setItem(themeKey,appearance).catch(()=>{});
  };
  const finish = async (destination: 'signUp' | 'logIn') => {
    if (completing.current) return;
    completing.current = true;
    setBusy(true);
    setCompletionError('');
    try {
      await finishOnboarding(AsyncStorage);
      setRoute(destination);
    } catch {
      setCompletionError('We couldn’t save your progress. Please try again.');
    } finally {
      completing.current = false;
      setBusy(false);
    }
  };
  const next = () => {
    if (slide < 2) { setSlide(slide + 1); setCompletionError(''); }
    else void finish('signUp');
  };
  const logout=async()=>{
    if(completing.current)return;completing.current=true;setBusy(true);setLogoutError('');
    try{
      const confirmed=await signOut();setAccount(undefined);setIdentityPrompt(false);setOffline(false);setHomeFocus(undefined);setRoute('logIn');
      if(!confirmed)setLogoutError('You’re signed out on this device. Reconnect to manage your other sessions.');
    }catch{setLogoutError('Couldn’t log out. Check your connection and try again.');}
    finally{completing.current=false;setBusy(false);}
  };

  let screen;
  if (startupError) {
    screen = <View style={styles.status}>
      <Label accessibilityRole="alert">We couldn’t open Bridle. Please try again.</Label>
      <Button label="Retry" onPress={() => setAttempt(attempt + 1)} />
    </View>;
  } else if ((!loaded && !fontError) || !ready) {
    screen = <View style={styles.status} accessibilityLabel="Opening Bridle" accessibilityState={{ busy: true }}>
      <ActivityIndicator color={palettes[theme].accent} />
    </View>;
  } else if (preview === 'components') {
    screen = <ComponentPreview onTheme={switchTheme} />;
  } else if (route === 'launch') {
    screen = <Launch open={() => { setSlide(0); setRoute('welcome'); }} />;
  } else if (route === 'welcome') {
    screen = <Welcome slide={slide} busy={busy} error={completionError} next={next} back={back}
      skip={() => void finish('signUp')} login={() => void finish('logIn')} onTheme={switchTheme} />;
  } else if (route === 'signUp') {
    screen = <SignupFlow bindBack={bindSignupBack} onTheme={switchTheme}
      onExit={()=>{ setSlide(2);setRoute('welcome'); }} onLogin={()=>setRoute('logIn')}
      onVerified={verified=>{ setAccount(verified);setIdentityPrompt(verified.newAccount!==false);setRoute('home'); }} />;
  } else if (route === 'logIn' || route === 'recovery') {
    screen = <View style={styles.flex}>
      {offline && <Surface>
        <Label tone="muted" accessibilityRole="alert">We couldn’t check your session. Check your connection and try again.</Label>
        <Button label="Retry session check" secondary onPress={() => setAttempt(attempt + 1)} />
      </Surface>}
      {!!logoutError&&<Label tone="error" accessibilityRole="alert">{logoutError}</Label>}
      <AccessFlow key={route} purpose={route==='recovery'?'recovery':'login'} bindBack={bindSignupBack} onTheme={switchTheme}
        onExit={()=>{setSlide(2);setRoute('welcome');}} onNavigate={setRoute}
        onAuthenticated={verified=>{setAccount(verified);setOffline(false);setLogoutError('');setIdentityPrompt(!!verified.newAccount);setRoute('home');}}/>
    </View>;
  } else if (route === 'home') {
    screen = <>
      <Home mode={theme} onTheme={switchTheme} navigate={navigateFeature} account={account} onIdentity={()=>setRoute('identity')}
        fixtureVariant={preview==='home'?homeFixtureVariant:undefined} focusOnReturn={homeFocus}/>
      <Overlay visible={identityPrompt} title="Verify your identity" onClose={()=>setIdentityPrompt(false)} hideHeaderTitle
        headerLeading={<View style={{width:54,height:54,borderRadius:15,backgroundColor:palettes[theme].soft,alignItems:'center',justifyContent:'center'}}>
          <Image source={theme==='dark'?shieldDark:shieldLight} style={{width:28,height:28}} />
        </View>}>
        <View style={{ gap:16 }}>
          <Label weight="bold" style={{fontSize:35,lineHeight:40,letterSpacing:-1.15}}>Verify your identity</Label>
          <Label tone="muted">Complete identity verification before you buy or sell crypto.</Label>
          <AuthSubmit label="Verify now" busy={false} onPress={()=>{ setIdentityPrompt(false);setRoute('identity'); }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Maybe later" onPress={()=>setIdentityPrompt(false)}
            style={{minHeight:44,alignItems:'center',justifyContent:'center'}}><Label weight="bold" tone="tintInk">Maybe later</Label></Pressable>
        </View>
      </Overlay>
    </>;
  } else if (route === 'identity') {
    screen = <VerificationFlow back={()=>setRoute(identityReturn)} onTheme={switchTheme}
      onSummary={value=>setAccount(current=>current?{...current,kycStatus:value.state}:current)}/>;
  } else if (route==='banks') {
    const bankPreviewOrigin=preview==='banks'&&(process.env.EXPO_PUBLIC_BRIDLE_BANK_FLOW==='buy'||process.env.EXPO_PUBLIC_BRIDLE_BANK_FLOW==='sell')?process.env.EXPO_PUBLIC_BRIDLE_BANK_FLOW:undefined;
    screen=<BankAccountFlow key={account?.userId??'preview'} back={()=>setRoute(bankReturn)} onTheme={switchTheme} bindBack={bindBankBack}
      origin={bankPreviewOrigin} scope={bankPreviewOrigin?{country:'NG',currency:'NGN'}:undefined} onSelected={bankPreviewOrigin?()=>setRoute('home'):undefined}/>;
  } else if(route==='transactions') {
    screen=<ReceivedHistory key={account?.userId??'preview'} back={()=>setRoute('home')} onTheme={switchTheme} bindBack={bindBankBack}/>;
  } else if(route==='rewards') {
    screen=<Rewards back={()=>setRoute('home')} open={action=>{
      if(action==='identity'){setIdentityReturn('rewards');setRoute('identity');}
      else {setBankReturn('rewards');setRoute('banks');}
    }}/>;
  } else if(route==='sell') {
    screen=<TradeGate back={()=>setRoute('home')} verify={openIdentity} existingOrder={hasExistingSellOrder}><SellFlow key={account?.userId??'preview'} back={()=>setRoute('home')} onTheme={switchTheme} bindBack={bindBankBack}/></TradeGate>;
  } else if(route==='buy') {
    screen=<TradeGate back={()=>setRoute('home')} verify={openIdentity} existingOrder={hasExistingBuyOrder}><BuyFlow key={account?.userId??'preview'} back={()=>setRoute('home')} onTheme={switchTheme} bindBack={bindBankBack}/></TradeGate>;
  } else if(route==='profile'&&account) {
    screen=<Profile account={account} back={()=>setRoute('home')} theme={theme} onTheme={switchTheme} onAppearanceSaved={applyAppearance} logout={()=>void logout()} open={target=>{
      if(target==='banks'){setBankReturn('profile');setRoute('banks');}
      else if(target==='rewards')setRoute('rewards');
      else if(target==='identity')setRoute('identity');
      else if(target==='support')setRoute('support');
      else setRoute('security' as Route);
    }}/>;
  } else if(route==='support') {
    screen=<Support back={()=>setRoute('profile')}/>;
  } else if(route==='security') {
    screen=<Security back={()=>setRoute('profile')} onSignedOut={()=>{setAccount(undefined);setIdentityPrompt(false);setRoute('logIn');}}/>;
  } else {
    screen = <ScrollView contentContainerStyle={styles.destination}>
      <View style={styles.header}>
        <IconButton label="Back to Home" icon="back" onPress={() => setRoute('home')} />
        <Label accessibilityRole="header" size="title" weight="bold">{destinations[route]}</Label>
      </View>
      <Surface><Label tone="muted">{featureAvailability[route]}</Label></Surface>
    </ScrollView>;
  }
  return <SafeAreaProvider>
    <ThemeContext.Provider value={theme}>
      <SafeAreaView style={[styles.flex, { backgroundColor: palettes[theme].canvas }]}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        {screen}
      </SafeAreaView>
    </ThemeContext.Provider>
  </SafeAreaProvider>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  status: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 20 },
  destination: { width: '100%', maxWidth: 500, alignSelf: 'center', padding: 24, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
