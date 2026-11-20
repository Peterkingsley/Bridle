import {useCallback,useEffect,useRef,useState,type ReactNode,type Ref} from 'react';
import {AccessibilityInfo,AppState,BackHandler,Linking,Platform,Pressable,ScrollView,TextInput,View,findNodeHandle} from 'react-native';
import {coinSymbols,estimateAmount,formatDecimal,type Coin,type RateCatalog,type IndicativeRate,type OrderSide} from '@bridle/domain';
import {font,useTheme} from './theme';
import {CoinMark} from './ui/CoinMark';
import {Icon} from './ui/Icon';
import {HomeLabel,HomeStroke,homeBox,useHomeScale} from './home-design';
import {accountRequest} from './auth/api';
import {calculateEstimate,checkedIndicative,checkedRateCatalog,compatiblePair,rateState} from './rates/model';

type Picker='crypto'|'fiat'|'amount';
interface Option {key:string;label:string;description?:string;icon?:ReactNode;code?:string;}
const blank:RateCatalog={mode:'unavailable',state:'unavailable',assets:[],currencies:[],pairs:[]};
function focus(target:View|null){if(!target)return;if(Platform.OS==='web')target.focus();else{const id=findNodeHandle(target);if(id)AccessibilityInfo.setAccessibilityFocus(id);}}
export function CalculatorPreview(){
  const theme=useTheme(),s=useHomeScale();
  const [side,setSide]=useState<OrderSide>('sell'),[asset,setAsset]=useState('USDT'),[fiat,setFiat]=useState('NGN'),[amount,setAmount]=useState('500');
  const [catalog,setCatalog]=useState<RateCatalog>(blank),[catalogLoading,setCatalogLoading]=useState(true),[rate,setRate]=useState<IndicativeRate>();
  const [loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[clock,setClock]=useState(Date.now()),[revision,setRevision]=useState(0);
  const [picker,setPicker]=useState<Picker|null>(null),controller=useRef<AbortController|null>(null),pickerRef=useRef<View>(null),opener=useRef<Picker|null>(null);
  const assetRef=useRef<View>(null),fiatRef=useRef<View>(null),amountRef=useRef<View>(null);
  const refresh=useCallback(()=>setRevision(n=>n+1),[]);
  const closePicker=useCallback(()=>{setPicker(null);requestAnimationFrame(()=>focus(opener.current==='crypto'?assetRef.current:opener.current==='fiat'?fiatRef.current:amountRef.current));},[]);
  useEffect(()=>{
    const task=new AbortController();setCatalogLoading(true);
    void accountRequest<unknown>('/v1/rates/catalog',undefined,task.signal).then(value=>{if(!task.signal.aborted){setCatalog(checkedRateCatalog(value));setError('');setNotice('');}})
      .catch(()=>{if(!task.signal.aborted){setRate(undefined);setError('Rates are unavailable. Please try again.');}}).finally(()=>{if(!task.signal.aborted)setCatalogLoading(false);});
    return()=>task.abort();
  },[revision]);
  useEffect(()=>{
    const timer=setInterval(()=>setClock(Date.now()),10000),resume=AppState.addEventListener('change',state=>{if(state==='active'){setClock(Date.now());refresh();}});
    return()=>{clearInterval(timer);resume.remove();};
  },[refresh]);
  useEffect(()=>{
    controller.current?.abort();const task=new AbortController();controller.current=task;setRate(undefined);
    if(catalog.state!=='ready'||!catalog.pairs.some(p=>p.asset===asset&&p.fiat===fiat&&p.sides.includes(side))){setLoading(false);return()=>task.abort();}
    setLoading(true);setError('');
    void accountRequest<unknown>('/v1/rates/indicative?'+new URLSearchParams({asset,fiat,side}),undefined,task.signal).then(value=>{
      const next=checkedIndicative(value,asset,fiat,side);if(next.mode!==catalog.mode)throw Error('Rate mode changed');if(!task.signal.aborted){setRate(next);setClock(Date.now());}
    }).catch(()=>{if(!task.signal.aborted)setError('Rates are unavailable. Please try again.');}).finally(()=>{if(!task.signal.aborted)setLoading(false);});
    return()=>task.abort();
  },[asset,fiat,side,catalog]);
  useEffect(()=>{
    if(catalog.state!=='ready'||catalog.pairs.some(p=>p.asset===asset&&p.fiat===fiat&&p.sides.includes(side)))return;
    const pair=compatiblePair(catalog,side,asset,fiat);if(!pair)return;
    setAsset(pair.asset);setFiat(pair.fiat);setNotice('That combination is unavailable. A compatible currency was selected.');
  },[catalog,asset,fiat,side]);
  useEffect(()=>{
    if(!picker)return;focus(pickerRef.current);
    const back=Platform.OS==='web'?undefined:BackHandler.addEventListener('hardwareBackPress',()=>{closePicker();return true;});
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();closePicker();}};
    if(Platform.OS==='web')document.addEventListener('keydown',escape);
    return()=>{back?.remove();if(Platform.OS==='web')document.removeEventListener('keydown',escape);};
  },[picker,closePicker]);
  const selectedRate=rate?.asset===asset&&rate.fiat===fiat&&rate.side===side?rate:undefined;
  const state=rateState(selectedRate,clock),coin=catalog.assets.find(a=>a.code===asset),local=catalog.currencies.find(f=>f.code===fiat),isBuy=side==='buy';
  const usable=state==='fresh'||state==='stale',estimate=calculateEstimate(catalog,selectedRate,amount,clock);
  const ready=catalog.state==='ready',currentPair=catalog.pairs.some(p=>p.asset===asset&&p.fiat===fiat&&p.sides.includes(side));
  const shownPrice=(value:string|null|undefined)=>usable&&value?(local?.symbol??'')+formatDecimal(estimateAmount('1',value,'sell',0,local?.scale??2)):'—';
  const output=estimate.result==='—'?'—':(isBuy?'':local?.symbol??'')+formatDecimal(estimate.result);
  function select(nextAsset:string,nextFiat:string,nextSide:OrderSide){
    const pair=compatiblePair(catalog,nextSide,nextAsset,nextFiat);
    setSide(nextSide);setAsset(pair?.asset??nextAsset);setFiat(pair?.fiat??nextFiat);
    setNotice(pair&&(pair.asset!==nextAsset||pair.fiat!==nextFiat)?'That combination is unavailable. A compatible currency was selected.':'');
    if(nextAsset!==asset&&!isBuy)setAmount(catalog.assets.find(a=>a.code===(pair?.asset??nextAsset))?.presets[1]??'');
    if(nextSide!==side)setAmount(estimate.result==='—'?'':estimate.result);
  }
  const availableAssets=catalog.assets.filter(a=>catalog.pairs.some(p=>p.asset===a.code&&p.sides.includes(side))),availableFiat=catalog.currencies.filter(f=>catalog.pairs.some(p=>p.fiat===f.code&&p.sides.includes(side)));
  function open(next:Picker){opener.current=next;setPicker(next);}
  const coinIcon=coinSymbols.includes(asset as Coin)?<CoinMark coin={asset as Coin} size={18*s}/>:undefined;
  const chooseCoin=<HomePicker label={asset} icon={coinIcon} buttonRef={assetRef} disabled={!availableAssets.length} onPress={()=>open('crypto')}/>;
  const chooseFiat=<HomePicker label={fiat} buttonRef={fiatRef} disabled={!availableFiat.length} onPress={()=>open('fiat')}/>;
  const presets=(coin?.presets??[]).flatMap(value=>{
    if(!isBuy)return [{key:value,label:formatDecimal(value)+' '+asset}];
    if(!usable||!selectedRate?.price||!local)return [];
    const result=estimateAmount(value,selectedRate.price,'sell',coin!.scale,local.scale);return [{key:result,label:local.symbol+formatDecimal(result)+' '+fiat}];
  });
  const options:Option[]=picker==='crypto'?availableAssets.map(a=>({key:a.code,label:a.code,description:a.name,icon:coinSymbols.includes(a.code as Coin)?<CoinMark coin={a.code as Coin} size={24*s}/>:undefined})):
    picker==='fiat'?availableFiat.map(f=>({key:f.code,label:f.country,description:f.name,code:f.code})):presets;
  return <View testID="calculator-region" style={{width:347*s,gap:6*s}}>
    <View testID="rate-calculator" style={{width:347*s,height:329*s,borderRadius:20*s,backgroundColor:theme.panel}}>
      <HomeStroke radius={20} color={theme.line}/>
      {picker?<>
        <View ref={pickerRef} accessible accessibilityRole="header" accessibilityLabel={picker==='crypto'?'Choose cryptocurrency':picker==='fiat'?'Choose local currency':'Choose an amount'} style={homeBox(s,15,17,278,23)}>
          <HomeLabel fontSize={17} lineHeight={21} weight="bold">{picker==='crypto'?'Choose cryptocurrency':picker==='fiat'?'Choose local currency':'Choose an amount'}</HomeLabel>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close calculator picker" hitSlop={5} onPress={closePicker} style={[homeBox(s,298,12,34,34),{borderRadius:17*s,backgroundColor:theme.quiet,alignItems:'center',justifyContent:'center'}]}><Icon name="close" size={18*s} color={theme.ink}/></Pressable>
        <HomeLabel fontSize={11} lineHeight={14} tone="muted" style={homeBox(s,15,47,317,17)}>{picker==='crypto'?'Select a token for your estimate.':picker==='fiat'?'Select a currency for your estimate.':'Compare estimates with an example amount.'}</HomeLabel>
        <ScrollView testID="calculator-options" style={homeBox(s,15,picker==='crypto'?69:picker==='fiat'?73:79,317,picker==='crypto'?246:picker==='fiat'?239:230)} keyboardShouldPersistTaps="handled">
          {options.map(option=>{
            const selected=option.key===(picker==='crypto'?asset:picker==='fiat'?fiat:amount),kind=picker;
            return <Pressable key={option.key} accessibilityRole="button" accessibilityLabel={option.label} accessibilityState={{selected}} hitSlop={picker==='crypto'?4:1} onPress={()=>{if(kind==='crypto')select(option.key,fiat,side);else if(kind==='fiat')select(asset,option.key,side);else setAmount(option.key);closePicker();}}
              style={({pressed})=>({height:(picker==='crypto'?36:picker==='fiat'?43:51)*s,marginBottom:(picker==='crypto'?5:picker==='fiat'?5:8)*s,borderRadius:10*s,backgroundColor:selected?theme.soft:theme.quiet,opacity:pressed?0.75:1})}>
              <HomeStroke radius={10} color={selected?theme.accent:theme.line}/>
              {option.icon&&<View style={homeBox(s,9,6,24,24)}>{option.icon}</View>}
              {option.code&&<View style={[homeBox(s,9,9,50,25),{backgroundColor:theme.panel,borderRadius:13*s,justifyContent:'center',alignItems:'center'}]}><HomeLabel fontSize={10} weight="bold">{option.code}</HomeLabel></View>}
              <HomeLabel fontSize={picker==='amount'?16:picker==='fiat'?13:12} lineHeight={picker==='amount'?20:16} weight="bold" style={homeBox(s,picker==='crypto'?43:picker==='fiat'?67:13,picker==='crypto'?10:picker==='fiat'?6:15,252,22)}>{option.label}</HomeLabel>
              {option.description&&<HomeLabel fontSize={picker==='fiat'?10:11} lineHeight={14} tone="muted" style={homeBox(s,picker==='fiat'?67:105,picker==='fiat'?24:11,190,15)}>{option.description}</HomeLabel>}
              <View style={homeBox(s,282,picker==='crypto'?9:picker==='fiat'?13:17,18,18)}><Icon name={selected?'tick':'right'} size={18*s} color={selected?theme.accent:theme.muted}/></View>
            </Pressable>;
          })}
        </ScrollView>
      </>:<>
        <HomeLabel fontSize={17} lineHeight={21} weight="bold" style={homeBox(s,15,14,235,21)}>Rate calculator</HomeLabel>
        <View style={[homeBox(s,253,12,78,24),{backgroundColor:theme.soft,borderRadius:12*s}]}>
          <View style={[homeBox(s,9,9,6,6),{borderRadius:3*s,backgroundColor:theme.accent}]}/>
          <HomeLabel fontSize={10} lineHeight={12} weight="bold" tone="tintInk" style={homeBox(s,19,5,55,14)}>{catalog.mode==='mock'?'Sample':'Estimate'}</HomeLabel>
        </View>
        <View style={[homeBox(s,15,45,317,70),{backgroundColor:theme.quiet,borderRadius:13*s}]}>
          <HomeStroke radius={13} color={theme.line}/><View style={[homeBox(s,158,11,1,40),{backgroundColor:theme.line}]}/>
          {(['buy','sell'] as const).map((mode,i)=><View key={mode} style={homeBox(s,i?169:12,8,145,50)}>
            <HomeLabel fontSize={11} lineHeight={13} weight="bold" tone="muted">{mode==='buy'?'Buy':'Sell'} rate</HomeLabel>
            <HomeLabel fontSize={15} lineHeight={18} weight="bold" adjustsFontSizeToFit style={homeBox(s,0,15,140,18)}>{shownPrice(selectedRate?.prices[mode])}</HomeLabel>
            <HomeLabel fontSize={9} lineHeight={11} tone="muted" style={homeBox(s,0,35,140,11)}>per {asset}</HomeLabel>
          </View>)}
          <HomeLabel fontSize={9} lineHeight={11} tone="muted" style={homeBox(s,12,56,290,11)}>{catalog.mode==='mock'?'Sample rates · before fees':'Market reference · before fees/spread'}</HomeLabel>
        </View>
        <HomeLabel weight="bold" lineHeight={16} style={homeBox(s,15,134,150,16)}>Calculate</HomeLabel>
        {(['sell','buy'] as const).map((next,i)=><Pressable key={next} accessibilityRole="button" accessibilityLabel={(next==='buy'?'Buy':'Sell')+' rate'} accessibilityState={{selected:next===side}} hitSlop={9}
          onPress={()=>{if(next!==side)select(asset,fiat,next);}} style={[homeBox(s,174+i*81,126,75,30),{borderRadius:15*s,backgroundColor:next===side?theme.accent:theme.panel,alignItems:'center',justifyContent:'center'}]}>
          {next!==side&&<HomeStroke radius={15} color={theme.line}/>}<HomeLabel fontSize={11} lineHeight={14} weight="bold" tone={next===side?'onAccent':'ink'}>{next==='buy'?'Buy':'Sell'} rate</HomeLabel>
        </Pressable>)}
        <HomeAmount label="You send" y={163} value={amount} onChange={setAmount} unit={isBuy?fiat:asset} trailing={isBuy?chooseFiat:chooseCoin}/>
        <View accessible={false} style={[homeBox(s,162,236,24,24),{backgroundColor:theme.quiet,borderRadius:12*s,alignItems:'center',justifyContent:'center'}]}><Icon name="arrowDown" color={theme.muted} size={14*s}/></View>
        <HomeAmount label="You get" y={260} fieldY={276} value={output} result unit={isBuy?asset:fiat} trailing={isBuy?chooseCoin:chooseFiat}/>
      </>}
    </View>
    <View style={{flexDirection:'row',justifyContent:'space-between'}}><Utility label="Example amounts" buttonRef={amountRef} onPress={()=>open('amount')} disabled={!presets.length}/><Utility label="Refresh rates" onPress={refresh} disabled={loading||catalogLoading}/></View>
    <HomeLabel numberOfLines={0} fontSize={11} lineHeight={15} tone={estimate.error?'error':'muted'} style={{paddingHorizontal:4*s}} accessibilityLiveRegion="polite" accessibilityRole={estimate.error?'alert':undefined}>
      {estimate.error||(catalogLoading||loading?'Loading rates…':error||notice||(!ready?catalog.state==='empty'?'No supported pairs are available.':'Rates are currently unavailable.':!currentPair?'This pair is not supported in this mode.':state==='unavailable'?'Rates are currently unavailable.':state==='stale'?'Rates are stale. This estimate may be out of date.':catalog.mode==='mock'?'Sample estimate only. Not a trade quote.':'Reference estimate only. Buy/Sell prices exclude fees and spread.'))}
    </HomeLabel>
    {usable&&selectedRate?.sources.map(source=><Pressable key={source.name} accessibilityRole="link" onPress={()=>void Linking.openURL(source.name==='Powered by CoinGecko'?'https://www.coingecko.com/en/api':'https://frankfurter.dev/')} style={{minHeight:44,justifyContent:'center',paddingHorizontal:4*s}}><HomeLabel numberOfLines={0} fontSize={Math.max(11,10/s)} lineHeight={Math.max(15,14/s)} tone="muted">{source.name} · {source.name==='FX by Frankfurter'?source.asOf.slice(0,10):new Date(source.asOf).toLocaleString()}</HomeLabel></Pressable>)}
  </View>;
}
function Utility({label,onPress,disabled,buttonRef}:{label:string;onPress:()=>void;disabled?:boolean;buttonRef?:Ref<View>}){
  return <Pressable ref={buttonRef} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={{minHeight:44,justifyContent:'center',paddingHorizontal:4,opacity:disabled?0.5:1}}><HomeLabel fontSize={11} weight="bold">{label}</HomeLabel></Pressable>;
}
function HomePicker({label,onPress,icon,buttonRef,disabled}:{label:string;onPress:()=>void;icon?:ReactNode;buttonRef:Ref<View>;disabled?:boolean}){
  const theme=useTheme(),s=useHomeScale();return <Pressable ref={buttonRef} accessibilityRole="button" accessibilityLabel={'Choose '+label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={8} style={[homeBox(s,214,8,94,32),{borderRadius:16*s,backgroundColor:theme.panel,opacity:disabled?0.5:1}]}>
    <HomeStroke radius={16} color={theme.line}/>{icon&&<View style={homeBox(s,8,7,18,18)}>{icon}</View>}
    <HomeLabel fontSize={12} lineHeight={15} weight="bold" style={[homeBox(s,icon?31:9,8,icon?44:63,16),{textAlign:icon?'left':'center'}]}>{label}</HomeLabel><View style={homeBox(s,74,9,14,14)}><Icon name="down" color={theme.muted} size={14*s}/></View>
  </Pressable>;
}
function HomeAmount({label,value,onChange,trailing,result,y,fieldY=181,unit}:{label:string;value:string;onChange?:(value:string)=>void;trailing:ReactNode;result?:boolean;y:number;fieldY?:number;unit:string}){
  const theme=useTheme(),s=useHomeScale();return <>
    <HomeLabel fontSize={12} lineHeight={15} weight="bold" tone="muted" style={homeBox(s,15,y,300,15)}>{label}</HomeLabel>
    <View style={[homeBox(s,15,fieldY,317,48),{borderRadius:12*s,backgroundColor:result?theme.soft:theme.quiet}]}>
      {!result&&<HomeStroke radius={12} color={theme.line}/>}
      {onChange?<TextInput accessibilityLabel={label+' '+unit} inputMode="decimal" value={value} maxLength={50} onChangeText={onChange} placeholder="0" placeholderTextColor={theme.muted} style={[homeBox(s,12,0,195,48),{fontFamily:font.bold,fontSize:22*s,lineHeight:27*s,includeFontPadding:false,color:theme.ink,padding:0}]}/>:
        <HomeLabel testID="calculator-result" accessibilityLabel={label+' '+unit+': '+value} accessibilityLiveRegion="polite" fontSize={22} lineHeight={27} weight="bold" tone={result?'result':'ink'} adjustsFontSizeToFit style={homeBox(s,12,10,195,28)}>{value}</HomeLabel>}{trailing}
    </View>
  </>;
}
