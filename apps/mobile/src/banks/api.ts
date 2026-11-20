import type {BankAccounts,BankCatalog,BankLookup,BankScope,SavedBankAccount} from '@bridle/domain';
import {accountRequest} from '../auth/api';
import {checkedBankAccount,checkedBankAccounts} from './model';
export const bankAccounts=async(signal?:AbortSignal)=>checkedBankAccounts(await accountRequest<BankAccounts>('/v1/bank-accounts',undefined,signal));
export const bankCatalog=(signal?:AbortSignal)=>accountRequest<BankCatalog>('/v1/banks',undefined,signal);
export const lookupAccount=(input:BankScope&{bankId:string;accountNumber:string},signal?:AbortSignal)=>accountRequest<BankLookup>('/v1/bank-accounts/lookups',input,signal);
export const saveBankAccount=async(lookupId:string)=>checkedBankAccount(await accountRequest<SavedBankAccount>('/v1/bank-accounts',{lookupId,confirmed:true}));
export const selectBankAccount=async(id:string,scope:BankScope)=>checkedBankAccount(await accountRequest<SavedBankAccount>('/v1/bank-accounts/'+encodeURIComponent(id)+'?country='+encodeURIComponent(scope.country)+'&currency='+encodeURIComponent(scope.currency)));
