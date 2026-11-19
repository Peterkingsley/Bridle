import type {CalculatorAsset,CalculatorFiat,CalculatorPair} from '@bridle/domain';
export const assets:CalculatorAsset[]=[
  {code:'USDT',name:'Tether',scale:8,presets:['100','500','1000']},{code:'BTC',name:'Bitcoin',scale:8,presets:['0.002','0.01','0.02']},
  {code:'ETH',name:'Ethereum',scale:8,presets:['0.03','0.15','0.3']},{code:'BNB',name:'BNB',scale:8,presets:['0.2','1','2']},
  {code:'SOL',name:'Solana',scale:8,presets:['1','3','7']},{code:'XRP',name:'XRP',scale:6,presets:['200','1000','2000']},
];
// Calculator display precision is provisional; chain precision belongs to the
// separately approved executable asset/network catalog.
export const currencies:CalculatorFiat[]=[
  {code:'NGN',name:'Nigerian naira',country:'Nigeria',symbol:'₦',scale:2},
  {code:'ZAR',name:'South African rand',country:'South Africa',symbol:'R',scale:2},
  {code:'KES',name:'Kenyan shilling',country:'Kenya',symbol:'KSh ',scale:2},
  {code:'GHS',name:'Ghanaian cedi',country:'Ghana',symbol:'GH₵',scale:2},
  {code:'UGX',name:'Ugandan shilling',country:'Uganda',symbol:'USh ',scale:0},
];
export const allPairs:CalculatorPair[]=assets.flatMap(a=>currencies.map(f=>({asset:a.code,fiat:f.code,sides:['buy','sell']})));
export const coinIds:Record<string,string>={USDT:'tether',BTC:'bitcoin',ETH:'ethereum',BNB:'binancecoin',SOL:'solana',XRP:'ripple'};
export const sampleUsd:Record<string,string>={USDT:'1',BTC:'68431',ETH:'3276',BNB:'590',SOL:'152',XRP:'0.52'};
export const sampleFiat:Record<string,{buy:string;sell:string}>={NGN:{buy:'1566',sell:'1551'},ZAR:{buy:'18.6',sell:'18.32'},KES:{buy:'130.4',sell:'129'},GHS:{buy:'12.2',sell:'12.05'},UGX:{buy:'3720',sell:'3670'}};

export function configuredPairs(value?:string):CalculatorPair[] {
  if(value===undefined)return allPairs.map(p=>({...p,sides:[...p.sides]}));
  if(!value.trim())return [];
  const result:CalculatorPair[]=[];
  for(const item of value.split(',')){
    const [asset,fiat,side,...extra]=item.trim().split(':');
    if(extra.length||!assets.some(a=>a.code===asset)||!currencies.some(f=>f.code===fiat)||side!=='buy'&&side!=='sell')throw Error('Invalid indicative market; use ASSET:FIAT:buy or ASSET:FIAT:sell.');
    const existing=result.find(p=>p.asset===asset&&p.fiat===fiat);if(existing){if(!existing.sides.includes(side))existing.sides.push(side);}else result.push({asset:asset!,fiat:fiat!,sides:[side]});
  }
  return result;
}
