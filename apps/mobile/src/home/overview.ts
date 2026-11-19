import type {HomeFixtureVariant,HomeOverview,HomeSummary} from '@bridle/domain';

export const emptyHomeSummary:HomeSummary={tier:null,experience:null,volume:null,growth:null,level:null};
export function homeFixture(variant:HomeFixtureVariant='populated'):HomeSummary {
  return {tier:'Bronze Trader',experience:variant==='new_account'?'0 / 1,000 XP':variant==='populated'?'320 / 1,000 XP':'370 / 1,000 XP',
    volume:variant==='new_account'?'$0.00':'$3,519.03',growth:variant==='new_account'?'+0.0%':'+12.4%',level:variant==='new_account'?'Level 1':'Level 2'};
}
export function checkedHomeOverview(value:unknown,userId:string):HomeOverview {
  if(!value||typeof value!=='object')throw Error('Your Home summary is currently unavailable.');
  const v=value as Partial<HomeOverview>;
  if(v.userId!==userId||v.dataMode!=='account'||!['empty','ready','unavailable'].includes(v.state??'')||!v.updatedAt||!Number.isFinite(Date.parse(v.updatedAt))||!v.summary)throw Error('Your Home summary is currently unavailable.');
  for(const key of ['tier','experience','volume','growth','level'] as const){const field=v.summary[key];if(field!==null&&(typeof field!=='string'||field.length>100))throw Error('Your Home summary is currently unavailable.');}
  return v as HomeOverview;
}
