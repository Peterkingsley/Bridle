import type {Environment,Money,OrderSide,Quote,AssetNetwork,TradeEligibility} from './index.js';

export type RateMode='mock'|'reference'|'unavailable';
export interface CalculatorAsset {code:string;name:string;scale:number;presets:string[];}
export interface CalculatorFiat {code:string;name:string;country:string;symbol:string;scale:number;}
export interface CalculatorPair {asset:string;fiat:string;sides:OrderSide[];}
export interface RateCatalog {
  mode:RateMode;state:'ready'|'empty'|'unavailable';assets:CalculatorAsset[];currencies:CalculatorFiat[];pairs:CalculatorPair[];
}
export interface RateSource {name:string;url:string;asOf:string;}
export interface IndicativeRate {
  kind:'indicative';tradable:false;mode:RateMode;state:'fresh'|'stale'|'unavailable'|'unsupported';
  asset:string;fiat:string;side:OrderSide;price:string|null;prices:{buy:string|null;sell:string|null};
  sources:RateSource[];updatedAt:string|null;staleAt:string|null;expiresAt:string|null;refreshAfter:string;
  pricing:'sample_spread'|'market_reference';
}
// A reference estimate cannot be passed to quote acceptance. This envelope is a
// server-owned extension of the existing persisted Quote, not a quote endpoint.
export interface ExecutableQuoteContract {
  kind:'executable';environment:Environment;quote:Quote;assetNetwork:AssetNetwork;
  input:Money;output:Money;eligibility:TradeEligibility;issuedAt:string;
}
