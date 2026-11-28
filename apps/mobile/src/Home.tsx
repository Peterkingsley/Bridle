import { useCallback,useEffect,useRef,useState } from 'react';
import type {Ref} from 'react';
import { AccessibilityInfo,ActivityIndicator,Platform,Pressable,RefreshControl,ScrollView,View,findNodeHandle,useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import type {HomeFixtureVariant,HomeOverview,HomeSummary,PreviewTheme,AccountProfile} from '@bridle/domain';
import { useTheme } from './theme';
import { Button,Label,Surface } from './ui/core';
import { Icon, type IconName } from './ui/Icon';
import { Overlay } from './ui/overlay';
import { CalculatorPreview } from './CalculatorPreview';
import { HomeLabel, HomeScale, HomeStroke, homeBox, homeDesign, useHomeScale } from './home-design';
import volumeDark from '../assets/home/volume-dark.png';
import volumeLight from '../assets/home/volume-light.png';
import tierDark from '../assets/home/tier-dark.png';
import tierLight from '../assets/home/tier-light.png';
import {accountRequest} from './auth/api';
import {checkedHomeOverview,emptyHomeSummary,homeFixture} from './home/overview';

export const destinations = {
  profile:'Profile',banks:'Bank Accounts',transactions:'Transactions',rewards:'Rewards · Missions',buy:'Buy Crypto',sell:'Sell Crypto',notifications:'Notifications',security:'Security',
} as const;
export type Destination = keyof typeof destinations;
const menuItems = [['profile','profile'],['banks','bank'],['transactions','transactions'],['rewards','rewards']] as const satisfies ReadonlyArray<readonly [Destination,IconName]>;
export type HomeFocusTarget='menu'|'avatar'|'bank'|'buy'|'sell'|'notifications';

export function Home({mode,onTheme,navigate,account,onIdentity,fixtureVariant,focusOnReturn}:{
  mode:PreviewTheme;onTheme:()=>void;navigate:(route:Destination,origin?:HomeFocusTarget)=>void;account?:AccountProfile;onIdentity?:()=>void;
  fixtureVariant?:HomeFixtureVariant;focusOnReturn?:HomeFocusTarget;
}) {
  const theme=useTheme();
  const [menu,setMenu]=useState(false);
  const [overview,setOverview]=useState<HomeOverview>(),[loading,setLoading]=useState(false),[error,setError]=useState('');
  const request=useRef<AbortController|null>(null),menuTrigger=useRef<View>(null),triggers=useRef<Partial<Record<HomeFocusTarget,View|null>>>({});
  const userId=account?.userId;
  const refresh=useCallback(async()=>{
    if(fixtureVariant!==undefined||!userId)return;
    request.current?.abort();const controller=new AbortController();request.current=controller;setLoading(true);setError('');
    try{const next=checkedHomeOverview(await accountRequest<unknown>('/v1/home',undefined,controller.signal),userId);if(!controller.signal.aborted)setOverview(next);}
    catch{if(!controller.signal.aborted)setError('Your Home summary is currently unavailable. Please try again.');}
    finally{if(!controller.signal.aborted)setLoading(false);}
  },[userId,fixtureVariant]);
  useEffect(()=>{setOverview(undefined);void refresh();return()=>request.current?.abort();},[refresh]);
  useEffect(()=>{
    if(!focusOnReturn)return;
    const frame=requestAnimationFrame(()=>{const target=focusOnReturn==='menu'?menuTrigger.current:triggers.current[focusOnReturn];if(!target)return;
      if(Platform.OS==='web')target.focus();else{const id=findNodeHandle(target);if(id)AccessibilityInfo.setAccessibilityFocus(id);}});
    return()=>cancelAnimationFrame(frame);
  },[focusOnReturn]);
  const {width}=useWindowDimensions();
  const insets=useSafeAreaInsets();
  const scale=Math.min(width,homeDesign.frameWidth)/homeDesign.frameWidth;
  const bodyWidth=homeDesign.contentWidth*scale;
  const snapshot=overview?.userId===userId?overview:undefined;
  const summary=fixtureVariant!==undefined?homeFixture(fixtureVariant):snapshot?.summary??emptyHomeSummary;
  const initials=account?.fullName.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()||(fixtureVariant!==undefined?'MO':'BR');
  const needsKyc=account?account.kycStatus!=='verified':fixtureVariant==='new_account';
  const showStatus=fixtureVariant===undefined&&(loading||!!error||snapshot?.state!=='ready');
  return <HomeScale.Provider value={scale}>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      refreshControl={fixtureVariant===undefined?<RefreshControl refreshing={loading} onRefresh={()=>void refresh()} tintColor={theme.accent}/>:undefined}
      contentContainerStyle={{alignItems:'center',paddingTop:Math.max(16*scale,homeDesign.contentTop*scale-insets.top),paddingBottom:24*scale,gap:homeDesign.gap*scale}}>
      <View style={{width:bodyWidth,height:42*scale}}>
        <Pressable ref={menuTrigger} accessibilityRole="button" accessibilityLabel="Open menu" hitSlop={6} onPress={()=>setMenu(true)}
          style={[homeBox(scale,0,0,41,41),{backgroundColor:theme.menu,borderRadius:21*scale,alignItems:'center',justifyContent:'center'}]}>
          <Icon name="menu" color={theme.ink} size={20*scale}/>
        </Pressable>
        <HomeLabel fontSize={18} weight="bold" style={homeBox(scale,53,9.5,185,22)}>Hi Bridle</HomeLabel>
        <Pressable ref={node=>{triggers.current.notifications=node;}} accessibilityRole="button" accessibilityLabel="Notifications" hitSlop={6} onPress={()=>navigate('notifications','notifications')}
          style={[homeBox(scale,253,0,41,41),{backgroundColor:theme.menu,borderRadius:21*scale,alignItems:'center',justifyContent:'center'}]}>
          <Icon name="bell" color={theme.ink} size={19*scale}/>
        </Pressable>
        <Pressable ref={node=>{triggers.current.avatar=node;}} accessibilityRole="button" accessibilityLabel="Profile" hitSlop={6} onPress={()=>navigate('profile','avatar')}
          style={[homeBox(scale,305,0,42,42),{backgroundColor:theme.avatar,borderRadius:21*scale,alignItems:'center',justifyContent:'center'}]}>
          <HomeLabel weight="bold" tone="onAccent">{initials}</HomeLabel>
        </Pressable>
      </View>
      <VolumeCard summary={summary} mode={mode} fixture={fixtureVariant!==undefined} stale={!!error&&!!snapshot} onBank={()=>navigate('banks','bank')}
        bankRef={node=>{triggers.current.bank=node;}} onIdentity={needsKyc?onIdentity:undefined}/>
      {showStatus&&<View style={{width:bodyWidth}}>
        <Surface>
          {loading&&<View accessibilityLabel={snapshot?'Refreshing Home':'Loading Home'} accessibilityState={{busy:true}}><ActivityIndicator color={theme.accent}/></View>}
          <Label tone="muted" accessibilityRole={error?'alert':undefined}>{error?(snapshot?'Couldn’t refresh Home. Showing the last loaded summary.':error):snapshot?.state==='empty'?'No completed trades yet. Trader rewards data is unavailable.':snapshot?.state==='ready'?'Your account summary is up to date.':loading?'Loading your account summary…':'Some account totals are not available yet.'}</Label>
          <Button label="Refresh Home" secondary loading={loading} onPress={()=>void refresh()}/>
        </Surface>
      </View>}
      <View style={{width:bodyWidth,height:80*scale,flexDirection:'row',gap:11*scale}}>
        <Shortcut destination="buy" buttonRef={node=>{triggers.current.buy=node;}} onPress={()=>navigate('buy','buy')}/>
        <Shortcut destination="sell" buttonRef={node=>{triggers.current.sell=node;}} onPress={()=>navigate('sell','sell')}/>
      </View>
      <CalculatorPreview/>
      {fixtureVariant===undefined&&!showStatus&&<View style={{width:bodyWidth}}><Button label="Refresh Home" secondary onPress={()=>void refresh()}/></View>}
    </ScrollView>
    <Overlay visible={menu} title="Bridle" placement="menu" returnFocusRef={menuTrigger} onClose={()=>setMenu(false)}>
      {menuItems.map(([key,icon])=><MenuRow key={key} label={key==='rewards'?'Rewards':destinations[key]} icon={icon} onPress={()=>{setMenu(false);navigate(key,'menu');}}/>)}
      <MenuRow last label={mode==='dark'?'Light Mode':'Dark Mode'} icon={mode==='dark'?'sun':'moon'} onPress={()=>{setMenu(false);onTheme();}}/>
    </Overlay>
  </HomeScale.Provider>;
}

function VolumeCard({summary,mode,onBank,onIdentity,bankRef,fixture,stale}:{summary:HomeSummary;mode:PreviewTheme;onBank:()=>void;onIdentity?:()=>void;bankRef:Ref<View>;fixture:boolean;stale:boolean}) {
  const theme=useTheme(),s=useHomeScale();
  return <View style={{width:347*s,height:198*s}}>
    <View style={homeBox(s,0,0,347,110)}>
      <Image accessible={false} source={mode==='dark'?tierDark:tierLight} contentFit="fill" style={homeBox(s,0,0,347,110)}/>
      <HomeLabel weight="bold" tone="onAccent" style={homeBox(s,15,14,160,16)}>{summary.tier??'Trader tier'}</HomeLabel>
      <HomeLabel weight="bold" fontSize={11} style={[homeBox(s,187,17,145,13),{color:'#222B0D',textAlign:'right'}]}>{summary.experience??'XP unavailable'}</HomeLabel>
    </View>
    <View style={homeBox(s,0,44,347,154)}>
      <Image accessible={false} source={mode==='dark'?volumeDark:volumeLight} contentFit="fill" style={homeBox(s,0,0,347,154)}/>
      <HomeLabel weight="bold" tone="muted" style={homeBox(s,15,20,220,16)}>Total Volume{fixture?' · Sample':stale?' · Saved':''}</HomeLabel>
      <HomeLabel fontSize={34} lineHeight={41} weight="bold" adjustsFontSizeToFit minimumFontScale={0.65}
        style={homeBox(s,13,40,223,41)}>{summary.volume??'—'}</HomeLabel>
      <View style={[homeBox(s,242,47,90,39),{backgroundColor:theme.growth,borderRadius:9*s,paddingHorizontal:9*s,paddingVertical:5*s,alignItems:'flex-end',gap:2*s}]}>
        <HomeLabel fontSize={12} lineHeight={15} weight="bold" tone="tintInk">{summary.growth?(summary.growth.startsWith('-')?'↘ ':'↗ ')+summary.growth:'—'}</HomeLabel>
        <HomeLabel fontSize={10} lineHeight={12} tone="muted">this week</HomeLabel>
      </View>
      <HomeLabel fontSize={11} lineHeight={13} weight="bold" style={homeBox(s,15,126,150,13)}>{summary.level??'Level —'}</HomeLabel>
      {onIdentity&&<Pressable accessibilityRole="button" accessibilityLabel="Complete KYC" hitSlop={9} onPress={onIdentity}
        style={({pressed})=>[homeBox(s,78,117,128,30),{backgroundColor:theme.accent,borderRadius:15*s,alignItems:'center',justifyContent:'center',opacity:pressed?0.8:1}]}>
        <HomeLabel fontSize={10.5} lineHeight={13} weight="bold" tone="onAccent">Complete KYC</HomeLabel>
      </Pressable>}
    </View>
    <Pressable ref={bankRef} accessibilityRole="button" accessibilityLabel="Bank Accounts" hitSlop={6} onPress={onBank}
      style={({pressed})=>[homeBox(s,230,154,117,43),{backgroundColor:mode==='dark'?'#25271F':'#171A13',borderRadius:22*s,opacity:pressed?0.75:1}]}>
      <View style={[homeBox(s,8,9,25,25),{backgroundColor:theme.accent,borderRadius:13*s,alignItems:'center',justifyContent:'center'}]}>
        <Icon name="bank" color={theme.onAccent} size={14*s}/>
      </View>
      <HomeLabel fontSize={9.4} lineHeight={11} weight="bold" style={[homeBox(s,38,16,72,12),{color:'#F5F7EF'}]}>Bank Accounts</HomeLabel>
    </Pressable>
  </View>;
}

function Shortcut({destination,onPress,buttonRef}:{destination:'buy'|'sell';onPress:()=>void;buttonRef:Ref<View>}) {
  const theme=useTheme(),s=useHomeScale(),buy=destination==='buy';
  return <Pressable ref={buttonRef} accessibilityRole="button" accessibilityLabel={destinations[destination]} onPress={onPress}
    style={({pressed})=>({width:168*s,height:80*s,backgroundColor:theme.panel,borderRadius:18*s,opacity:pressed?0.8:1})}>
    <HomeStroke radius={18} color={theme.line}/>
    <View style={[homeBox(s,12,20,40,40),{borderRadius:20*s,backgroundColor:buy?theme.accent:theme.control,alignItems:'center',justifyContent:'center'}]}>
      <Icon name={destination} color={buy?theme.onAccent:theme.ink} size={18.1*s}/>
    </View>
    <HomeLabel weight="bold" lineHeight={16} style={homeBox(s,60,32,103,16)}>{destinations[destination]}</HomeLabel>
  </Pressable>;
}

function MenuRow({label,icon,onPress,last}:{label:string;icon:IconName;onPress:()=>void;last?:boolean}){
  const theme=useTheme();
  return <View style={{height:last?43:50}}>
    <View pointerEvents="none" style={{position:'absolute',left:0,right:0,top:-4,height:1,backgroundColor:theme.line}}/>
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={0.5} onPress={onPress}
      style={({pressed})=>({height:43,flexDirection:'row',alignItems:'center',gap:5,opacity:pressed?0.75:1})}>
      <View style={{width:24,alignItems:'center'}}><Icon name={icon} size={18} color={theme.ink}/></View>
      <Label weight="bold" style={{fontSize:14,lineHeight:17}}>{label}</Label>
    </Pressable>
  </View>;
}
