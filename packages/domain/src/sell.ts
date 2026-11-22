import type {Coin,Money,Quote,SavedBankAccount,OrderProjection} from './index.js';
export interface SellPair {id:string;asset:Coin;assetName:string;network:string;country:string;currency:string;fiatScale:number;assetScale:number;minAmount:string;maxAmount:string;estimatedTime:string;}
export interface SellEstimate {kind:'sell_estimate';mode:'mock';pairId:string;principal:Money;gross:Money;fee:Money;spread:Money;net:Money;price:string;}
export interface SellQuote {mode:'mock';snapshot:Quote;price:string;pairId:string;draftRevision:number;bank:SavedBankAccount;}
export interface SellDraftInput {pairId:string;amount:string;bankAccountId:string|null;}
export interface SellDepositIntent {id:string;orderId:string;mode:'mock';status:'prepared';asset:Coin;network:string;expected:Money;payout:SavedBankAccount;createdAt:string;}
export interface SellDraft extends SellDraftInput {id:string;revision:number;mode:'mock';confirmationKey:string;quote:SellQuote|null;bank:SavedBankAccount|null;order:OrderProjection|null;intent:SellDepositIntent|null;}
export type SellErrorCode='SELL_UNAVAILABLE'|'SELL_NOT_FOUND'|'SELL_CONFLICT'|'SELL_UNSUPPORTED'|'SELL_INVALID_AMOUNT'|'SELL_INVALID_BANK'|'SELL_QUOTE_EXPIRED'|'SELL_QUOTE_CHANGED'|'SELL_QUOTE_LIMIT';
