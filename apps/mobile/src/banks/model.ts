import type {BankAccounts,BankLookup,BankScope,SavedBankAccount} from '@bridle/domain';

export function checkedBankAccount(value:SavedBankAccount):SavedBankAccount{
  if(!value||!value.id||!value.bankId||!value.bankName||!value.accountName||value.accountName.length>100||value.mode!=='mock'||value.status!=='verified'||
    !/^•••• [0-9]{4}$/.test(value.maskedNumber)||!/^[A-Z]{2}$/.test(value.country)||!/^[A-Z]{3}$/.test(value.currency)||typeof value.isDefault!=='boolean')throw Error('Invalid bank account response.');
  return value;
}
export function checkedBankAccounts(value:BankAccounts):BankAccounts{
  if(!value||!['mock','unavailable'].includes(value.mode)||value.available!==(value.mode==='mock')||!Array.isArray(value.accounts))throw Error('Invalid bank account response.');
  value.accounts.forEach(checkedBankAccount);if(value.mode==='unavailable'&&value.accounts.length)throw Error('Bank service unavailable.');return value;
}
export function lookupMatches(value:BankLookup|undefined,bankId:string,number:string,now=Date.now()):value is BankLookup{
  return !!value&&value.mode==='mock'&&value.bankId===bankId&&value.maskedNumber==='•••• '+number.slice(-4)&&Date.parse(value.expiresAt)>now;
}
export function compatibleAccounts(accounts:readonly SavedBankAccount[],scope:BankScope){return accounts.filter(a=>a.status==='verified'&&a.country===scope.country&&a.currency===scope.currency);}
// The caller keeps its trade draft; only its account reference is replaced.
export function withBankSelection<T extends {country:string;currency:string;bankAccountId?:string}>(draft:T,account:SavedBankAccount):T{
  checkedBankAccount(account);if(account.country!==draft.country||account.currency!==draft.currency)throw Error('Incompatible bank account.');
  return {...draft,bankAccountId:account.id};
}
