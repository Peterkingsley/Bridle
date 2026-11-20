import type {Coin,Money,Quote,SavedBankAccount,OrderProjection} from './index.js';
export interface BuyPair {
 id:string;asset:Coin;assetName:string;network:string;country:string;currency:string;fiatScale:number;assetScale:number;
 minAmount:string;maxAmount:string;estimatedTime:string;tagRequired:boolean;fixtureAddress:string;
}
export interface BuyEstimate {kind:'buy_estimate';mode:'mock';pairId:string;principal:Money;gross:Money;fee:Money;spread:Money;net:Money;price:string;}
export interface BuyQuote {mode:'mock';snapshot:Quote;price:string;pairId:string;draftRevision:number;}
export interface BuyDraftInput {pairId:string;amount:string;address:string;tag:string;bankAccountId:string|null;}
export interface BuyDraft extends BuyDraftInput {
 id:string;revision:number;mode:'mock';confirmationKey:string;quote:BuyQuote|null;bank:SavedBankAccount|null;order:OrderProjection|null;
}
export type BuyErrorCode='BUY_UNAVAILABLE'|'BUY_NOT_FOUND'|'BUY_CONFLICT'|'BUY_UNSUPPORTED'|'BUY_INVALID_AMOUNT'|'BUY_INVALID_DESTINATION'|'BUY_INVALID_BANK'|'BUY_QUOTE_EXPIRED'|'BUY_QUOTE_CHANGED'|'BUY_QUOTE_LIMIT';
