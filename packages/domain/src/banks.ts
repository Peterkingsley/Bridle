export type BankMode='unavailable'|'mock';
export type BankErrorCode='BANKS_UNAVAILABLE'|'UNSUPPORTED_BANK'|'INVALID_ACCOUNT'|'LOOKUP_UNAVAILABLE'|'NAME_REVIEW_REQUIRED'|'LOOKUP_EXPIRED'|'LOOKUP_LIMIT'|'NOT_FOUND';
export interface BankScope {country:string;currency:string;}
export interface BankOption extends BankScope {id:string;name:string;accountNumberLength:number;}
export interface SavedBankAccount extends BankScope {
  id:string;bankId:string;bankName:string;accountName:string;maskedNumber:string;
  mode:'mock';status:'verified';isDefault:boolean;
}
export interface BankAccounts {mode:BankMode;available:boolean;accounts:SavedBankAccount[];}
export interface BankCatalog {mode:BankMode;scopes:BankScope[];banks:BankOption[];}
export interface BankLookup {
  id:string;bankId:string;bankName:string;country:string;currency:string;accountName:string;
  maskedNumber:string;expiresAt:string;mode:'mock';
}
