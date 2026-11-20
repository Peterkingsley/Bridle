import {useCallback,useContext,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Keyboard,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import type {BankAccounts,BankCatalog,BankLookup,BankScope,SavedBankAccount} from '@bridle/domain';
import {ThemeContext,font,useTheme} from '../theme';
import {Button,IconButton,Label,Surface} from '../ui/core';
import {Icon} from '../ui/Icon';
import {Overlay} from '../ui/overlay';
import {bankAccounts,bankCatalog,lookupAccount,saveBankAccount,selectBankAccount} from './api';
import {compatibleAccounts,lookupMatches} from './model';

type Origin='management'|'buy'|'sell';
export function BankAccountFlow({back,onTheme,origin='management',scope,initialSelection,onSelected,bindBack}:{
  back:()=>void;onTheme:()=>void;origin?:Origin;scope?:BankScope;initialSelection?:string;
  onSelected?:(account:SavedBankAccount)=>void;bindBack?:(handler:(()=>void)|null)=>void;
}){
  const theme=useTheme(),mode=useContext(ThemeContext),picker=origin!=='management';
  const [view,setView]=useState<'list'|'add'|'saved'>('list'),[data,setData]=useState<BankAccounts>(),[catalog,setCatalog]=useState<BankCatalog>();
  const [loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [bankId,setBankId]=useState(''),[number,setNumber]=useState(''),[lookup,setLookup]=useState<BankLookup>(),[looking,setLooking]=useState(false);
  const [bankOpen,setBankOpen]=useState(false),[selected,setSelected]=useState(initialSelection),[saved,setSaved]=useState<SavedBankAccount>();
  const alive=useRef(true),running=useRef(false),bankButton=useRef<View>(null);
  const [lookupAttempt,setLookupAttempt]=useState(0);
  const bank=catalog?.banks.find(b=>b.id===bankId);
  const accounts=data?.accounts??[],eligible=scope?compatibleAccounts(accounts,scope):[],active=eligible.find(a=>a.id===selected);
  const reload=useCallback(async(signal?:AbortSignal)=>{
    setLoading(true);setLoadError('');
    try{const [a,c]=await Promise.all([bankAccounts(signal),bankCatalog(signal)]);if(!alive.current||signal?.aborted)return;setData(a);setCatalog(c);}
    catch(failure){if(alive.current&&!signal?.aborted)setLoadError(failure instanceof Error?failure.message:'Couldn’t load bank accounts. Please try again.');}
    finally{if(alive.current&&!signal?.aborted)setLoading(false);}
  },[]);
  useEffect(()=>{alive.current=true;const controller=new AbortController();void reload(controller.signal);return()=>{alive.current=false;controller.abort();};},[reload]);
  const goBack=useCallback(()=>{
    if(bankOpen){setBankOpen(false);return;}
    if(busy)return;
    if(view==='saved'){setView('list');setError('');return;}
    if(view==='add'){Keyboard.dismiss();setNumber('');setLookup(undefined);setError('');setView('list');return;}
    back();
  },[back,bankOpen,busy,view]);
  useEffect(()=>{bindBack?.(goBack);return()=>bindBack?.(null);},[bindBack,goBack]);
  // Cancelling or changing input invalidates the previous lookup. Late responses cannot win.
  useEffect(()=>{
    setLookup(undefined);setError('');setLooking(false);
    if(view!=='add'||!bank||!new RegExp('^[0-9]{'+bank.accountNumberLength+'}$').test(number)||!data?.available)return;
    const controller=new AbortController();setLooking(true);
    const timer=setTimeout(()=>{void lookupAccount({country:bank.country,currency:bank.currency,bankId:bank.id,accountNumber:number},controller.signal).then(value=>{
      if(!controller.signal.aborted&&alive.current)setLookup(value);
    }).catch(failure=>{if(!controller.signal.aborted&&alive.current)setError(failure instanceof Error?failure.message:'Couldn’t check this account.');})
      .finally(()=>{if(!controller.signal.aborted&&alive.current)setLooking(false);});},400);
    return()=>{clearTimeout(timer);controller.abort();};
  },[view,bank,number,data?.available,lookupAttempt]);
  const [,setTick]=useState(0);
  useEffect(()=>{if(!lookup)return;const timer=setTimeout(()=>setTick(v=>v+1),Math.max(1,Date.parse(lookup.expiresAt)-Date.now()+10));return()=>clearTimeout(timer);},[lookup]);
  const ready=lookupMatches(lookup,bankId,number);
  function add(){setNumber('');setLookup(undefined);setError('');setBankId(catalog?.banks.find(b=>!scope||(b.country===scope.country&&b.currency===scope.currency))?.id??'');setView('add');}
  async function save(){
    if(running.current||!lookup||!ready)return;running.current=true;setBusy(true);setError('');Keyboard.dismiss();
    try{
      const account=await saveBankAccount(lookup.id);if(!alive.current)return;
      setSaved(account);setSelected(account.id);setData(current=>current?{...current,accounts:current.accounts.some(a=>a.id===account.id)?current.accounts:[...current.accounts,account]}:current);
      setNumber('');setLookup(undefined);setView('saved');
    }catch(failure){if(alive.current)setError(failure instanceof Error?failure.message:'Couldn’t add this account. Please try again.');}
    finally{running.current=false;if(alive.current)setBusy(false);}
  }
  async function choose(){
    if(running.current||!active||!scope||!onSelected)return;running.current=true;setBusy(true);setError('');
    try{const checked=await selectBankAccount(active.id,scope);if(alive.current)onSelected(checked);}
    catch(failure){if(alive.current)setError(failure instanceof Error?failure.message:'Check this account before continuing.');}
    finally{running.current=false;if(alive.current)setBusy(false);}
  }
  function accountRow(account:SavedBankAccount,isSelected=false,manage=false){
    return <Pressable key={account.id} disabled={manage||busy} accessibilityRole={manage?undefined:'radio'}
      accessibilityLabel={account.bankName+', '+account.accountName+', '+account.maskedNumber+', '+account.currency}
      accessibilityState={manage?undefined:{checked:isSelected,disabled:busy}} onPress={()=>setSelected(account.id)}
      style={[manage?styles.managedRow:styles.pickerRow,{backgroundColor:isSelected?theme.bankSelection:manage?theme.canvas:theme.panel,borderColor:isSelected?theme.bankSelectionLine:manage?theme.bankOutline:theme.line},!manage&&!isSelected&&{minHeight:67,borderWidth:0,borderBottomWidth:1,borderRadius:0}]}>
      {manage?<Label style={{fontSize:24,width:26}}>{account.country==='NG'?'🇳🇬':'🇺🇸'}</Label>:<View style={[styles.bankTile,{backgroundColor:theme.quiet}]}><Icon name="bank" size={19} color={isSelected?theme.tintInk:theme.muted}/></View>}
      <View style={{flex:1,minWidth:0,gap:4}}><Label weight="bold" style={{fontSize:manage?14:15}}>{account.bankName}</Label>
        {manage?<Label tone="muted" style={{fontSize:12,lineHeight:16}}>{account.accountName} · {account.maskedNumber}</Label>:
          <View style={{flexDirection:'row',gap:4,alignItems:'center'}}><Label tone="muted" numberOfLines={1} style={{fontSize:12,lineHeight:16,flexShrink:1}}>{account.accountName}</Label><Label tone="muted" style={{fontSize:12,lineHeight:16,flexShrink:0}}>· {account.maskedNumber}</Label></View>}
        {manage&&<Label tone="muted" style={{fontSize:12}}>{account.currency} - {account.currency==='NGN'?'Nigerian Naira':'US Dollar'}</Label>}
      </View>
      {manage?account.isDefault&&<View style={[styles.tag,{backgroundColor:theme.accent}]}><Label tone="onAccent" style={{fontSize:10}}>Default</Label></View>:
        <><View style={[styles.tag,{backgroundColor:theme.quiet}]}><Label tone="tintInk" weight="bold" style={{fontSize:10}}>{account.currency}</Label></View>{isSelected&&<View style={[styles.checked,{backgroundColor:theme.accent}]}><Icon name="tick" size={13} color={theme.onAccent}/></View>}</>}
    </Pressable>;
  }
  const heading=view==='add'?'Add Bank Account':view==='saved'?'Bank accounts':picker?(origin==='buy'?'Buy Crypto':'Sell Crypto'):'Bank Accounts';
  return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <View style={[styles.page,{backgroundColor:theme.canvas}]}>
      <View style={styles.header}>
        {view!=='saved'?<Pressable accessibilityRole="button" accessibilityLabel={view==='list'?'Back from bank accounts':'Back to bank accounts'} disabled={busy} onPress={goBack} style={styles.back}><Icon name="back" size={26} color={theme.ink}/></Pressable>:<View style={{width:44}}/>}
        <Label weight="bold" accessibilityRole="header" style={{fontSize:18,lineHeight:28,flex:1,textAlign:'center'}}>{heading}</Label>
        <IconButton label={mode==='dark'?'Switch to light mode':'Switch to dark mode'} icon={mode==='dark'?'sun':'moon'} onPress={onTheme}/>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content,view==='saved'&&{flexGrow:1,paddingTop:60}]}>
        {data?.mode==='mock'&&<Label size="caption" tone="tintInk">Test bank accounts · Fake details only</Label>}
        {view==='list'&&<>
          {picker?<View style={{gap:6}}><Label weight="bold" style={{fontSize:20,lineHeight:24}}>{origin==='buy'?'How will you pay?':'Where should we send your money?'}</Label><Label tone="muted" size="small">{origin==='buy'?'Select the account you’ll pay from.':'Select a payout account.'}</Label></View>:
            data&&<Label tone="muted" style={{fontSize:14,lineHeight:20}}>{accounts.length} linked · used to pay for and receive crypto trades</Label>}
          {loading&&<View accessibilityLabel="Loading bank accounts" accessibilityState={{busy:true}}><ActivityIndicator color={theme.accent}/></View>}
          {!!loadError&&<Surface><Label accessibilityRole="alert">{loadError}</Label><Button label="Retry bank accounts" onPress={()=>void reload()}/></Surface>}
          {!loading&&!loadError&&data&&!data.available&&<Surface><Label weight="bold">Bank lookup unavailable</Label><Label tone="muted">Bank account verification is currently unavailable. Please try again later.</Label><Button label="Retry bank accounts" secondary onPress={()=>void reload()}/></Surface>}
          {!loading&&!loadError&&data?.available&&<>
            {picker?<>
              {!scope&&<Label accessibilityRole="alert">Choose a trade country and currency before selecting an account.</Label>}
              {active&&<View style={{gap:8}}><Label size="small" weight="bold" tone="muted">{origin==='buy'?'Paying from':'Payout account'}</Label>{accountRow(active,true)}</View>}
              <View style={{gap:8}}><Label size="small" tone="muted" weight="bold">{active?'Other saved accounts':'Saved accounts'}</Label>
                <View style={[styles.accountCard,{borderColor:theme.line,backgroundColor:theme.panel}]} accessibilityRole="radiogroup">
                  {eligible.filter(a=>a.id!==active?.id).map(a=>accountRow(a))}
                  {!eligible.length&&<Label tone="muted" style={{padding:16}}>No verified accounts for this country and currency.</Label>}
                  <Pressable accessibilityRole="button" accessibilityLabel="Add Bank Account" onPress={add} disabled={!scope} style={styles.addInline}><Label weight="bold" tone="tintInk" style={{fontSize:14}}>＋ Add Bank Account</Label></Pressable>
                </View>
              </View>
              <Button label="Continue" trailingIcon="arrow" style={{minHeight:53,borderRadius:15}} textStyle={{fontSize:14}} disabled={!active||!onSelected} loading={busy} onPress={()=>void choose()}/>
            </>:<>
              {!accounts.length&&<Surface><Label weight="bold">No bank accounts yet</Label><Label tone="muted">Add a verified bank account to use for eligible trades.</Label></Surface>}
              {accounts.map(a=>accountRow(a,false,true))}
              <Pressable accessibilityRole="button" accessibilityLabel="Add Account" onPress={add} style={[styles.addButton,{borderColor:theme.accent}]}><Label weight="bold" tone="tintInk" style={{fontSize:16}}>＋ Add Account</Label></Pressable>
            </>}
          </>}
        </>}
        {view==='add'&&<>
          <View style={{gap:6}}><Label style={styles.fieldLabel}>Select Bank</Label>
            <Pressable ref={bankButton} accessibilityRole="button" accessibilityLabel={'Select Bank: '+(bank?.name??'Choose bank')} accessibilityState={{expanded:bankOpen,disabled:busy}} disabled={busy} onPress={()=>{Keyboard.dismiss();setBankOpen(true);}} style={[styles.field,{borderColor:theme.bankOutline,backgroundColor:theme.bankInput,flexDirection:'row',alignItems:'center'}]}>
              <Label style={{fontSize:14,flex:1}}>{bank?.name??'Select a bank'}</Label><Icon name="down" color={theme.muted} size={16}/>
            </Pressable>
            {bank&&<Label size="caption" tone="muted">{bank.country} · {bank.currency}</Label>}
          </View>
          <View style={{gap:6}}><Label style={styles.fieldLabel}>Account Number</Label>
            <TextInput accessibilityLabel="Account Number" accessibilityHint={data?.mode==='mock'?'Use a documented fake test account number.':undefined} value={number} editable={!busy&&data?.available}
              inputMode="numeric" autoComplete="off" maxLength={34} placeholder="Account number" placeholderTextColor={theme.muted}
              onChangeText={value=>{setLookup(undefined);setError('');setNumber(value);}} style={[styles.field,{fontFamily:font.regular,fontSize:14,color:theme.ink,borderColor:theme.bankOutline,backgroundColor:theme.bankInput,paddingHorizontal:24}]}/>
            {!!number&&bank&&!new RegExp('^[0-9]{'+bank.accountNumberLength+'}$').test(number)&&<Label tone="error" size="small">Enter {bank.accountNumberLength} digits.</Label>}
          </View>
          <View style={{gap:6}}><Label style={styles.fieldLabel}>Account Name</Label><View style={[styles.field,{borderColor:theme.bankOutline,backgroundColor:theme.bankInput,justifyContent:'center',paddingHorizontal:24}]}>
            {looking?<ActivityIndicator accessibilityLabel="Checking account name" color={theme.accent}/>:<Label accessibilityLiveRegion="polite" style={{fontSize:14}} tone={lookup?'ink':'muted'}>{lookup?.accountName??'Verified name appears here'}</Label>}
          </View></View>
          <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Icon name="lock" color={theme.tintInk} size={16}/><Label size="small" tone="muted">Only masked account details are saved.</Label></View>
          {lookup&&!ready&&<Label accessibilityRole="alert" tone="error" size="small">Account verification expired. Re-enter the number to check again.</Label>}
          {(!!error||(lookup&&!ready))&&<Button label="Retry account lookup" secondary disabled={looking||busy} onPress={()=>setLookupAttempt(v=>v+1)}/>}
          {data?.mode==='mock'&&<Label size="caption" tone="muted">Test number: 0000000001. These accounts cannot receive real payments.</Label>}
          <Button label="Add Account" style={{minHeight:52}} textStyle={{fontSize:14}} disabled={!ready||looking} loading={busy} onPress={()=>void save()}/>
        </>}
        {view==='saved'&&saved&&<>
          <View style={[styles.successTile,{backgroundColor:theme.soft}]}><Icon name="tick" color={theme.tintInk} size={25}/></View>
          <Label tone="tintInk" weight="bold" style={{fontSize:11}}>ACCOUNT SAVED</Label>
          <Label weight="bold" accessibilityRole="header" style={{fontSize:28,lineHeight:33}}>Bank account added</Label>
          <Label tone="muted" style={{fontSize:14,lineHeight:18}}>Your new bank account is ready to use for eligible Bridle transactions.</Label>
          <Surface style={{borderRadius:15,gap:13}}>{[['Bank name',saved.bankName],['Account number',saved.maskedNumber],['Account name',saved.accountName]].map(([label,value])=><View key={label} style={{gap:4}}><Label weight="bold" tone="muted" style={{fontSize:11}}>{label}</Label><Label weight="bold" style={{fontSize:14}}>{value}</Label></View>)}</Surface>
          <View style={{flex:1,minHeight:40}}/><Button label={picker?'Continue to account selection':'Back to bank accounts'} style={{minHeight:49,borderRadius:14}} textStyle={{fontSize:16}} onPress={goBack}/>
        </>}
        {!!error&&<Label accessibilityRole="alert" tone="error" style={{fontSize:13,lineHeight:19}}>{error}</Label>}
      </ScrollView>
      <Overlay visible={bankOpen} title="Select Bank" onClose={()=>setBankOpen(false)} returnFocusRef={bankButton}>
        {(catalog?.banks??[]).filter(b=>!scope||(b.country===scope.country&&b.currency===scope.currency)).map(b=><Pressable key={b.id} accessibilityRole="button" accessibilityLabel={b.name+', '+b.currency} accessibilityState={{selected:b.id===bankId}} onPress={()=>{setBankId(b.id);setLookup(undefined);setBankOpen(false);}} style={[styles.bankOption,{borderColor:theme.line,backgroundColor:b.id===bankId?theme.soft:theme.panel}]}><Label style={{fontSize:14}}>{b.name}</Label><Label size="caption" tone="muted">{b.country} · {b.currency}</Label></Pressable>)}
      </Overlay>
    </View>
  </KeyboardAvoidingView>;
}
const styles=StyleSheet.create({
  page:{flex:1,width:'100%',maxWidth:400,alignSelf:'center'},header:{height:56,flexDirection:'row',alignItems:'center',paddingHorizontal:12},back:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  content:{padding:20,gap:16},managedRow:{minHeight:90,borderWidth:1,borderRadius:16,padding:16,flexDirection:'row',gap:14,alignItems:'center'},
  pickerRow:{minHeight:76,borderWidth:1,borderRadius:16,paddingHorizontal:13,paddingVertical:12,flexDirection:'row',gap:12,alignItems:'center'},
  bankTile:{width:38,height:38,borderRadius:12,alignItems:'center',justifyContent:'center'},tag:{borderRadius:12,paddingHorizontal:8,paddingVertical:5},checked:{width:20,height:20,borderRadius:10,alignItems:'center',justifyContent:'center'},
  addButton:{minHeight:59,borderRadius:16,borderWidth:1,alignItems:'center',justifyContent:'center'},accountCard:{borderWidth:1,borderRadius:17,overflow:'hidden'},addInline:{minHeight:50,justifyContent:'center',alignItems:'center'},
  fieldLabel:{fontSize:14,lineHeight:20},field:{minHeight:46,borderWidth:1,borderRadius:13,paddingHorizontal:13,paddingVertical:12},successTile:{width:47,height:47,borderRadius:14,alignItems:'center',justifyContent:'center'},bankOption:{minHeight:48,borderBottomWidth:1,padding:13,flexDirection:'row',justifyContent:'space-between',gap:8},
});
