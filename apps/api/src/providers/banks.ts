import type {BankMode,BankOption,BankScope} from '@bridle/domain';

export type BankResolution={kind:'verified';accountName:string;lastFour:string;providerReference:string}|{kind:'invalid'}|{kind:'unavailable'}|{kind:'name_review'};
export interface BankAdapter {
  mode:BankMode;
  scopes:readonly BankScope[];
  banks:readonly BankOption[];
  resolve(bank:BankOption,accountNumber:string):Promise<BankResolution>;
}
export const unavailableBanks:BankAdapter={mode:'unavailable',scopes:[],banks:[],async resolve(){return {kind:'unavailable'};}};
// These identifiers and numbers are fixtures, not a real bank directory or name service.
export const mockBankAdapter:BankAdapter={
  mode:'mock',scopes:[{country:'NG',currency:'NGN'},{country:'US',currency:'USD'}],
  banks:['Access Bank','GTBank','Zenith Bank','UBA','Kuda Bank'].map((name,i)=>({id:'fixture-ng-'+i,name,country:'NG',currency:'NGN',accountNumberLength:10}))
    .concat([{id:'fixture-us-wise',name:'Wise Bank',country:'US',currency:'USD',accountNumberLength:10}]),
  async resolve(bank,accountNumber){
    if(accountNumber==='0000000002')return {kind:'unavailable'};
    if(accountNumber==='0000000003')return {kind:'name_review'};
    if(!['0000000001','0123456789','0123456790','0123456791'].includes(accountNumber))return {kind:'invalid'};
    return {kind:'verified',accountName:accountNumber==='0000000001'?'Demo Account':'Moreblessing Ogbogo',lastFour:accountNumber.slice(-4),providerReference:'fixture:'+bank.id+':'+accountNumber.slice(-4)};
  },
};
