import { useContext,type ReactNode } from 'react';
import { KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,TextInput,View } from 'react-native';
import { Image } from 'expo-image';
import Svg,{Circle,Path} from 'react-native-svg';
import { ThemeContext,useTheme } from '../theme';
import { Label } from '../ui/core';
import { Icon,type IconName } from '../ui/Icon';
import backDark from '../../assets/auth/back-dark.svg';
import backLight from '../../assets/auth/back-light.svg';
import sunDark from '../../assets/auth/sun-dark.svg';
import moonLight from '../../assets/auth/moon-light.svg';
import mailDark from '../../assets/auth/mail-dark.svg';
import mailLight from '../../assets/auth/mail-light.svg';

export function AuthPage({children,back,onTheme,disabled,spacing=23}:{children:ReactNode;back:()=>void;onTheme:()=>void;disabled?:boolean;spacing?:number}) {
  const mode=useContext(ThemeContext),theme=useTheme();
  return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView contentContainerStyle={[styles.page,{gap:spacing}]} keyboardShouldPersistTaps="handled">
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={disabled} onPress={back}
          style={[styles.iconButton,{backgroundColor:theme.panel,borderColor:theme.line}]}>
          <Image source={mode==='dark'?backDark:backLight} style={{width:22,height:22}} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={mode==='dark'?'Light Mode':'Dark Mode'} onPress={onTheme} style={styles.iconButton}>
          <Image source={mode==='dark'?sunDark:moonLight} style={{width:13,height:13}} />
        </Pressable>
      </View>
      {children}
    </ScrollView>
  </KeyboardAvoidingView>;
}
export function AuthHeading({title,copy,icon}:{title:string;copy:string;icon?:IconName|'mail'}) {
  const theme=useTheme(),mode=useContext(ThemeContext);
  return <>
    {icon&&<View style={[styles.tile,{backgroundColor:theme.soft}]}>
      {icon==='mail'?<Image source={mode==='dark'?mailDark:mailLight} style={{width:31,height:31}}/>:<Icon name={icon} size={31} color={theme.tintInk}/>}
    </View>}
    <View style={{gap:9}}>
      <Label accessibilityRole="header" weight="bold" style={styles.title}>{title}</Label>
      <Label tone="muted" style={{lineHeight:22}}>{copy}</Label>
    </View>
  </>;
}
export function CodeEntry({value,onChange,label,error,disabled}:{value:string;onChange:(code:string)=>void;label:string;error?:boolean;disabled?:boolean}) {
  const theme=useTheme();
  return <View style={{gap:8}}>
    <Label size="small" weight="bold">{label}</Label>
    <View style={{height:50}}>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.digits}>
        {Array.from({length:6},(_,i)=><View key={i} style={[styles.digit,{backgroundColor:theme.panel,borderColor:error?theme.error:i===Math.min(value.length,5)?theme.tintInk:theme.line}]}>
          <Label tone={value[i]?'ink':'muted'} style={{fontSize:20}}>{value[i]??'–'}</Label>
        </View>)}
      </View>
      <TextInput accessibilityLabel={label} value={value} onChangeText={text=>onChange(text.replace(/\D/g,'').slice(0,6))}
        editable={!disabled} inputMode="numeric" keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code"
        maxLength={20} autoCorrect={false} caretHidden style={[StyleSheet.absoluteFill,{color:'transparent',opacity:0.02,fontSize:20}]} />
    </View>
  </View>;
}
export function LoginError({message}:{message:string}) {
  const mode=useContext(ThemeContext),theme=useTheme();
  const invalid=message.startsWith('Email or password is incorrect');
  const color=mode==='dark'?'#FFA8A2':'#9B2C27';
  return <View accessibilityRole="alert" style={{backgroundColor:mode==='dark'?'#281917':'#FFF0EE',borderRadius:13,paddingVertical:11,paddingHorizontal:13,flexDirection:'row',gap:10}}>
    <Svg width={19} height={19} viewBox="0 0 20 20" accessible={false}>
      <Circle cx={10} cy={10} r={7.6} stroke={color} strokeWidth={1.5} fill="none"/>
      <Path d="M10 6.4v4.2m0 3h.01" stroke={color} strokeWidth={1.6} strokeLinecap="round"/>
    </Svg>
    <View style={{flex:1,gap:2}}><Label weight="bold" size="small" style={{color}}>{invalid?'Email or password is incorrect':'Couldn’t log in'}</Label>
      <Label style={{fontSize:12,color:theme.ink}}>{invalid?'Check your details and try again.':message}</Label></View>
  </View>;
}
const styles=StyleSheet.create({
  flex:{flex:1},page:{width:'100%',maxWidth:400,alignSelf:'center',padding:24,gap:23,paddingBottom:40},
  top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  iconButton:{width:44,height:44,borderRadius:22,borderWidth:1,borderColor:'transparent',alignItems:'center',justifyContent:'center'},
  tile:{width:60,height:60,borderRadius:17,alignItems:'center',justifyContent:'center'},
  title:{fontSize:35,lineHeight:40,letterSpacing:-1.15},digits:{flexDirection:'row',gap:8,justifyContent:'space-between'},
  digit:{flex:1,maxWidth:50,height:50,borderRadius:12,borderWidth:1,alignItems:'center',justifyContent:'center'},
});
