import {decimalString,moneyFromMinorUnits,parseMoney,type BuyDraft,type BuyDraftInput,type BuyPair,type Money} from '@bridle/domain';
export function displayBuyMoney(m:Money){moneyFromMinorUnits(m.unit,m.minorUnits);return decimalString(BigInt(m.minorUnits),m.unit.scale);}
export function changeBuyPair(input:BuyDraftInput,pair:BuyPair,previous?:BuyPair):BuyDraftInput{
 const incompatible=!previous||previous.asset!==pair.asset||previous.network!==pair.network;
 return {...input,pairId:pair.id,address:incompatible?'':input.address,tag:incompatible?'':input.tag,bankAccountId:previous?.country===pair.country&&previous?.currency===pair.currency?input.bankAccountId:null};
}
export function buyAmountError(pair:BuyPair|undefined,value:string){
 if(!pair)return 'Select a token and network.';
 try{const unit={id:'fixture:'+pair.currency,scale:pair.fiatScale},m=parseMoney(unit,value);if(BigInt(m.minorUnits)<BigInt(parseMoney(unit,pair.minAmount).minorUnits)||BigInt(m.minorUnits)>BigInt(parseMoney(unit,pair.maxAmount).minorUnits))throw Error();return '';}
 catch{return `Enter ${pair.minAmount}–${pair.maxAmount} ${pair.currency}, with up to ${pair.fiatScale} decimal places.`;}
}
export function checkedBuyDraft(d:BuyDraft):BuyDraft{
 if(!d||!d.id||d.mode!=='mock'||!Number.isSafeInteger(d.revision)||d.revision<0||typeof d.confirmationKey!=='string'||['pairId','amount','address','tag'].some(k=>typeof d[k as keyof BuyDraft]!=='string'))throw Error('Invalid purchase draft.');
 if(d.quote){const q=d.quote.snapshot;if(d.quote.mode!=='mock'||d.quote.pairId!==d.pairId||d.quote.draftRevision!==d.revision||q.side!=='buy'||q.environment!=='mock'||!Array.isArray(q.fees)||q.fees.length!==1||!Number.isFinite(Date.parse(q.expiresAt)))throw Error('Invalid purchase quote.');
  for(const m of [q.principal,q.grossProceeds,q.netProceeds,q.spread,...q.fees])moneyFromMinorUnits(m.unit,m.minorUnits);
  if(BigInt(q.grossProceeds.minorUnits)-BigInt(q.spread.minorUnits)-q.fees.reduce((sum,f)=>sum+BigInt(f.minorUnits),0n)!==BigInt(q.netProceeds.minorUnits))throw Error('Invalid purchase totals.');
 }
 return d;
}
