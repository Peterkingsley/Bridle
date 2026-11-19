import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { coinSymbols, type Coin } from '@bridle/domain';
import { font, useTheme } from './theme';
import { CoinMark } from './ui/CoinMark';
import { Icon } from './ui/Icon';
import { PickerSheet } from './ui/overlay';
import { HomeLabel, HomeStroke, homeBox, useHomeScale } from './home-design';

const fiat = {
  NGN:{country:'Nigeria',symbol:'₦',buy:1566,sell:1551},
  ZAR:{country:'South Africa',symbol:'R',buy:18.6,sell:18.32},
  KES:{country:'Kenya',symbol:'KSh ',buy:130.4,sell:129},
  GHS:{country:'Ghana',symbol:'GH₵',buy:12.2,sell:12.05},
  UGX:{country:'Uganda',symbol:'USh ',buy:3720,sell:3670},
} as const;
const coins:Record<Coin,{label:string;fixtureUsd:number;amount:string}>={
  USDT:{label:'Tether',fixtureUsd:1,amount:'500'},BTC:{label:'Bitcoin',fixtureUsd:68431,amount:'0.01'},
  ETH:{label:'Ethereum',fixtureUsd:3276,amount:'0.15'},BNB:{label:'BNB',fixtureUsd:590,amount:'1'},
  SOL:{label:'Solana',fixtureUsd:152,amount:'3'},XRP:{label:'XRP',fixtureUsd:0.52,amount:'1000'},
};
type Fiat=keyof typeof fiat;
type Mode='Buy'|'Sell';
const number=(value:number,digits=2)=>value.toLocaleString('en-US',{maximumFractionDigits:digits});

export function CalculatorPreview(){
  const theme=useTheme(),s=useHomeScale();
  const [mode,setMode]=useState<Mode>('Sell');
  const [coin,setCoin]=useState<Coin>('USDT');
  const [currency,setCurrency]=useState<Fiat>('NGN');
  const [amount,setAmount]=useState('500');
  const [picker,setPicker]=useState<'crypto'|'fiat'|null>(null);
  const local=fiat[currency],asset=coins[coin],isBuy=mode==='Buy';
  // Indicative sandbox estimates; executable trading quotes are a later API module.
  const rate=asset.fixtureUsd*(isBuy?local.buy:local.sell);
  const total=isBuy?number(Number(amount)/rate,8):local.symbol+number(Number(amount)*rate);
  const chooseFiat=<HomePicker label={currency} onPress={()=>setPicker('fiat')}/>;
  const chooseCoin=<HomePicker label={coin} icon={<CoinMark coin={coin} size={18*s}/>} onPress={()=>setPicker('crypto')}/>;
  return <>
    <View style={{width:347*s,height:329*s,borderRadius:20*s,backgroundColor:theme.panel}}>
      <HomeStroke radius={20} color={theme.line}/>
      <HomeLabel fontSize={17} lineHeight={21} weight="bold" style={homeBox(s,15,14,235,21)}>Rate calculator</HomeLabel>
      <View style={[homeBox(s,253,12,78,24),{backgroundColor:theme.soft,borderRadius:12*s}]}>
        <View style={[homeBox(s,9,9,6,6),{borderRadius:3*s,backgroundColor:theme.accent}]}/>
        <HomeLabel fontSize={10} lineHeight={12} weight="bold" tone="tintInk" style={homeBox(s,19,5,55,14)}>Estimate</HomeLabel>
      </View>
      <View style={[homeBox(s,15,45,317,70),{backgroundColor:theme.quiet,borderRadius:13*s}]}>
        <HomeStroke radius={13} color={theme.line}/>
        <View style={[homeBox(s,158,11,1,40),{backgroundColor:theme.line}]}/>
        {(['Buy','Sell'] as const).map((side,i)=><View key={side} style={homeBox(s,i?169:12,8,145,50)}>
          <HomeLabel fontSize={11} lineHeight={13} weight="bold" tone="muted">{side} rate</HomeLabel>
          <HomeLabel fontSize={15} lineHeight={18} weight="bold" adjustsFontSizeToFit style={homeBox(s,0,15,140,18)}>
            {local.symbol}{number(asset.fixtureUsd*(side==='Buy'?local.buy:local.sell))}
          </HomeLabel>
          <HomeLabel fontSize={9} lineHeight={11} tone="muted" style={homeBox(s,0,35,140,11)}>per {coin}</HomeLabel>
        </View>)}
        <HomeLabel fontSize={9} lineHeight={11} tone="muted" style={homeBox(s,12,56,290,11)}>Indicative rates · before fees</HomeLabel>
      </View>
      <HomeLabel weight="bold" lineHeight={16} style={homeBox(s,15,134,150,16)}>Calculate</HomeLabel>
      {(['Sell','Buy'] as const).map((next,i)=><Pressable key={next} accessibilityRole="button" accessibilityLabel={next+' rate'}
        accessibilityState={{selected:next===mode}} hitSlop={9}
        onPress={()=>{if(mode===next)return;setMode(next);setAmount(next==='Buy'?String(Math.round(Number(asset.amount)*asset.fixtureUsd*local.buy)):asset.amount);}}
        style={[homeBox(s,174+i*81,126,75,30),{borderRadius:15*s,backgroundColor:next===mode?theme.accent:theme.panel,alignItems:'center',justifyContent:'center'}]}>
        {next!==mode&&<HomeStroke radius={15} color={theme.line}/>}
        <HomeLabel fontSize={11} lineHeight={14} weight="bold" tone={next===mode?'onAccent':'ink'}>{next} rate</HomeLabel>
      </Pressable>)}
      <HomeAmount label="You send" y={163} value={amount} onChange={value=>{if(/^\d{0,10}(?:\.\d{0,8})?$/.test(value))setAmount(value);}}
        trailing={isBuy?chooseFiat:chooseCoin}/>
      <View accessible={false} style={[homeBox(s,162,236,24,24),{backgroundColor:theme.quiet,borderRadius:12*s,alignItems:'center',justifyContent:'center'}]}>
        <Icon name="arrowDown" color={theme.muted} size={14*s}/>
      </View>
      <HomeAmount label="You get" y={260} fieldY={276} value={Number.isFinite(Number(amount))?total:'—'} result trailing={isBuy?chooseCoin:chooseFiat}/>
    </View>
    <PickerSheet title="Choose cryptocurrency" visible={picker==='crypto'} onClose={()=>setPicker(null)} selected={coin}
      options={coinSymbols.map(key=>({key,label:key,description:coins[key].label,icon:<CoinMark coin={key}/>}))}
      onSelect={key=>{const next=key as Coin;setCoin(next);if(!isBuy)setAmount(coins[next].amount);setPicker(null);}}/>
    <PickerSheet title="Choose local currency" visible={picker==='fiat'} onClose={()=>setPicker(null)} selected={currency}
      options={Object.entries(fiat).map(([key,value])=>({key,label:key,description:value.country}))}
      onSelect={key=>{setCurrency(key as Fiat);setPicker(null);}}/>
  </>;
}

function HomePicker({label,onPress,icon}:{label:string;onPress:()=>void;icon?:ReactNode}){
  const theme=useTheme(),s=useHomeScale();
  return <Pressable accessibilityRole="button" accessibilityLabel={'Choose '+label} onPress={onPress} hitSlop={8}
    style={[homeBox(s,214,8,94,32),{borderRadius:16*s,backgroundColor:theme.panel}]}>
    <HomeStroke radius={16} color={theme.line}/>
    {icon&&<View style={[homeBox(s,8,7,18,18),{alignItems:'center',justifyContent:'center'}]}>{icon}</View>}
    <HomeLabel fontSize={12} lineHeight={15} weight="bold" style={[homeBox(s,icon?31:9,8,icon?44:63,16),{textAlign:icon?'left':'center'}]}>{label}</HomeLabel>
    <View style={homeBox(s,74,9,14,14)}><Icon name="down" color={theme.muted} size={14*s}/></View>
  </Pressable>;
}
function HomeAmount({label,value,onChange,trailing,result,y,fieldY=181}:{
  label:string;value:string;onChange?:(value:string)=>void;trailing:ReactNode;result?:boolean;y:number;fieldY?:number;
}){
  const theme=useTheme(),s=useHomeScale();
  return <>
    <HomeLabel fontSize={12} lineHeight={15} weight="bold" tone="muted" style={homeBox(s,15,y,300,15)}>{label}</HomeLabel>
    <View style={[homeBox(s,15,fieldY,317,48),{borderRadius:12*s,backgroundColor:result?theme.soft:theme.quiet}]}>
      {!result&&<HomeStroke radius={12} color={theme.line}/>}
      {onChange?<TextInput accessibilityLabel={label} inputMode="decimal" value={value} onChangeText={onChange} placeholder="0" placeholderTextColor={theme.muted}
        style={[homeBox(s,12,0,195,48),{fontFamily:font.bold,fontSize:22*s,lineHeight:27*s,includeFontPadding:false,color:theme.ink,padding:0}]}/>
        :<HomeLabel fontSize={22} lineHeight={27} weight="bold" tone={result?'result':'ink'} adjustsFontSizeToFit
          style={homeBox(s,12,10,195,28)}>{value}</HomeLabel>}
      {trailing}
    </View>
  </>;
}
