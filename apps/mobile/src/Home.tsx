import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { previewHome, type PreviewTheme, type AccountProfile } from '@bridle/domain';
import { useTheme } from './theme';
import { Row } from './ui/core';
import { Icon, type IconName } from './ui/Icon';
import { CoinMark } from './ui/CoinMark';
import { Overlay } from './ui/overlay';
import { CalculatorPreview } from './CalculatorPreview';
import { HomeLabel, HomeScale, HomeStroke, homeBox, homeDesign, useHomeScale } from './home-design';
import volumeDark from '../assets/home/volume-dark.png';
import volumeLight from '../assets/home/volume-light.png';
import tierDark from '../assets/home/tier-dark.png';
import tierLight from '../assets/home/tier-light.png';

export const destinations = {
  profile:'Profile',banks:'Bank Accounts',transactions:'Transactions',rewards:'Rewards',buy:'Buy Crypto',sell:'Sell Crypto',
} as const;
export type Destination = keyof typeof destinations;
const menuItems = [['profile','profile'],['banks','bank'],['transactions','transactions'],['rewards','rewards']] as const satisfies ReadonlyArray<readonly [Destination,IconName]>;
type HomeSummary = Record<'initials'|'tier'|'experience'|'volume'|'growth'|'level',string>;

export function Home({mode,onTheme,navigate,account,onIdentity}:{
  mode:PreviewTheme;onTheme:()=>void;navigate:(route:Destination)=>void;account?:AccountProfile;onIdentity?:()=>void;
}) {
  const theme=useTheme();
  const [menu,setMenu]=useState(false);
  const {width}=useWindowDimensions();
  const insets=useSafeAreaInsets();
  const scale=Math.min(width,homeDesign.frameWidth)/homeDesign.frameWidth;
  const bodyWidth=homeDesign.contentWidth*scale;
  const summary:HomeSummary=account?{
    initials:account.fullName.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase(),
    tier:previewHome.tier,experience:'0 / 1,000 XP',volume:'$0.00',growth:'+0.0%',level:'Level 1',
  }:previewHome;
  return <HomeScale.Provider value={scale}>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={{alignItems:'center',paddingTop:Math.max(16*scale,homeDesign.contentTop*scale-insets.top),paddingBottom:24*scale,gap:homeDesign.gap*scale}}>
      <View style={{width:bodyWidth,height:42*scale}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open menu" hitSlop={6} onPress={()=>setMenu(true)}
          style={[homeBox(scale,0,0,41,41),{backgroundColor:theme.menu,borderRadius:21*scale,alignItems:'center',justifyContent:'center'}]}>
          <Icon name="menu" color={theme.ink} size={20*scale}/>
        </Pressable>
        <HomeLabel fontSize={18} weight="bold" style={homeBox(scale,53,9.5,185,22)}>Hi Bridle</HomeLabel>
        <View accessible={false} style={[homeBox(scale,253,0,41,41),{backgroundColor:theme.menu,borderRadius:21*scale,alignItems:'center',justifyContent:'center'}]}>
          <Icon name="bell" color={theme.ink} size={19*scale}/>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Profile" hitSlop={6} onPress={()=>navigate('profile')}
          style={[homeBox(scale,305,0,42,42),{backgroundColor:theme.avatar,borderRadius:21*scale,alignItems:'center',justifyContent:'center'}]}>
          <HomeLabel weight="bold" tone="onAccent">{summary.initials}</HomeLabel>
        </Pressable>
      </View>
      <VolumeCard summary={summary} mode={mode} onBank={()=>navigate('banks')}
        onIdentity={account&&account.kycStatus!=='verified'?onIdentity:undefined}/>
      <View style={{width:bodyWidth,height:80*scale,flexDirection:'row',gap:11*scale}}>
        <Shortcut destination="buy" onPress={()=>navigate('buy')}/>
        <Shortcut destination="sell" onPress={()=>navigate('sell')}/>
      </View>
      <CalculatorPreview/>
    </ScrollView>
    <Overlay visible={menu} title="Bridle" placement="menu" onClose={()=>setMenu(false)}>
      {menuItems.map(([key,icon])=><Row key={key} label={destinations[key]} icon={icon} onPress={()=>{setMenu(false);navigate(key);}}/>)}
      <Row label={mode==='dark'?'Light Mode':'Dark Mode'} icon={mode==='dark'?'sun':'moon'} onPress={()=>{setMenu(false);onTheme();}}/>
    </Overlay>
  </HomeScale.Provider>;
}

function VolumeCard({summary,mode,onBank,onIdentity}:{summary:HomeSummary;mode:PreviewTheme;onBank:()=>void;onIdentity?:()=>void}) {
  const theme=useTheme(),s=useHomeScale();
  return <View style={{width:347*s,height:242*s}}>
    <View style={homeBox(s,0,0,347,110)}>
      <Image accessible={false} source={mode==='dark'?tierDark:tierLight} contentFit="fill" style={homeBox(s,0,0,347,110)}/>
      <HomeLabel weight="bold" tone="onAccent" style={homeBox(s,15,14,160,16)}>{summary.tier}</HomeLabel>
      <HomeLabel weight="bold" fontSize={11} style={[homeBox(s,187,17,145,13),{color:'#222B0D',textAlign:'right'}]}>{summary.experience}</HomeLabel>
    </View>
    <View style={homeBox(s,0,44,347,198)}>
      <Image accessible={false} source={mode==='dark'?volumeDark:volumeLight} contentFit="fill" style={homeBox(s,0,0,347,198)}/>
      <HomeLabel weight="bold" tone="muted" style={homeBox(s,15,20,190,16)}>Total Volume</HomeLabel>
      <HomeLabel fontSize={34} lineHeight={41} weight="bold" adjustsFontSizeToFit minimumFontScale={0.65}
        style={homeBox(s,13,40,223,41)}>{summary.volume}</HomeLabel>
      <View style={[homeBox(s,242,47,90,39),{backgroundColor:theme.growth,borderRadius:9*s,paddingHorizontal:9*s,paddingVertical:5*s,alignItems:'flex-end',gap:2*s}]}>
        <HomeLabel fontSize={12} lineHeight={15} weight="bold" tone="tintInk">↗ {summary.growth}</HomeLabel>
        <HomeLabel fontSize={10} lineHeight={12} tone="muted">this week</HomeLabel>
      </View>
      <HomeLabel fontSize={11} lineHeight={13} weight="bold" style={homeBox(s,14,91,180,13)}>Live Rates</HomeLabel>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Indicative sample cryptocurrency rates"
        style={homeBox(s,14,111,319,33)} contentContainerStyle={{gap:7*s,paddingTop:s}}>
        {previewHome.rates.map(item=><View key={item.symbol} style={{width:128*s,height:31*s,borderRadius:9*s,backgroundColor:mode==='dark'?'#24281E':theme.quiet}}>
          <View style={[homeBox(s,5,6,19,19),{borderRadius:10*s,alignItems:'center',justifyContent:'center',backgroundColor:
            ({BTC:'transparent',ETH:'#EBEDFA',BNB:'#0B0E11',SOL:'#111118',XRP:'#222632'} as Record<string,string>)[item.symbol]}]}>
            <CoinMark coin={item.symbol} size={(({BTC:19,ETH:18.05,BNB:15.01,SOL:13.3,XRP:12.35} as Record<string,number>)[item.symbol]??19)*s}/>
          </View>
          <View style={homeBox(s,29,4.5,52,22)}>
            <HomeLabel fontSize={8} lineHeight={10} weight="bold" tone="muted">{item.symbol}</HomeLabel>
            <HomeLabel fontSize={10} lineHeight={12} weight="bold">{item.price}</HomeLabel>
          </View>
          <HomeLabel fontSize={8.5} lineHeight={10} tone="tintInk" weight="bold" style={[homeBox(s,86,10.5,38,10),{textAlign:'right'}]}>{item.change}</HomeLabel>
        </View>)}
      </ScrollView>
      <HomeLabel fontSize={11} lineHeight={13} weight="bold" style={homeBox(s,15,170,150,13)}>{summary.level}</HomeLabel>
      {onIdentity&&<Pressable accessibilityRole="button" accessibilityLabel="Complete KYC" hitSlop={9} onPress={onIdentity}
        style={({pressed})=>[homeBox(s,78,161,128,30),{backgroundColor:theme.accent,borderRadius:15*s,alignItems:'center',justifyContent:'center',opacity:pressed?0.8:1}]}>
        <HomeLabel fontSize={10.5} lineHeight={13} weight="bold" tone="onAccent">Complete KYC</HomeLabel>
      </Pressable>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Bank Accounts" hitSlop={6} onPress={onBank}
      style={({pressed})=>[homeBox(s,230,198,117,43),{backgroundColor:mode==='dark'?'#25271F':'#171A13',borderRadius:22*s,opacity:pressed?0.75:1}]}>
      <View style={[homeBox(s,8,9,25,25),{backgroundColor:theme.accent,borderRadius:13*s,alignItems:'center',justifyContent:'center'}]}>
        <Icon name="bank" color={theme.onAccent} size={14*s}/>
      </View>
      <HomeLabel fontSize={9.4} lineHeight={11} weight="bold" style={[homeBox(s,38,16,72,12),{color:'#F5F7EF'}]}>Bank Accounts</HomeLabel>
    </Pressable>
  </View>;
}

function Shortcut({destination,onPress}:{destination:'buy'|'sell';onPress:()=>void}) {
  const theme=useTheme(),s=useHomeScale(),buy=destination==='buy';
  return <Pressable accessibilityRole="button" accessibilityLabel={destinations[destination]} onPress={onPress}
    style={({pressed})=>({width:168*s,height:80*s,backgroundColor:theme.panel,borderRadius:18*s,opacity:pressed?0.8:1})}>
    <HomeStroke radius={18} color={theme.line}/>
    <View style={[homeBox(s,12,20,40,40),{borderRadius:20*s,backgroundColor:buy?theme.accent:theme.control,alignItems:'center',justifyContent:'center'}]}>
      <Icon name={destination} color={buy?theme.onAccent:theme.ink} size={18.1*s}/>
    </View>
    <HomeLabel weight="bold" lineHeight={16} style={homeBox(s,60,32,103,16)}>{destinations[destination]}</HomeLabel>
  </Pressable>;
}
