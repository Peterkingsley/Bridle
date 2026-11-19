import type {Environment,HomeOverview} from '@bridle/domain';
import type {Pool} from 'pg';

export interface HomeReader {forOwner(environment:Environment,userId:string):Promise<HomeOverview>;}
export function createHomeReader(pool:Pick<Pool,'query'>):HomeReader {
  return {async forOwner(environment,userId){
    const result=await pool.query<{has_completed:boolean}>(
      `SELECT EXISTS(SELECT 1 FROM bridle.orders WHERE environment=$1 AND user_id=$2 AND status='completed') AS has_completed`,[environment,userId]);
    if(typeof result.rows[0]?.has_completed!=='boolean')throw Error('Home summary unavailable');
    const hasCompleted=result.rows[0].has_completed;
    // Quote amounts have different units. A USD reporting-valuation contract and
    // the rewards read model do not exist yet; never sum local fiat or invent XP.
    return {userId,dataMode:'account',state:hasCompleted?'unavailable':'empty',updatedAt:new Date().toISOString(),
      summary:{volume:hasCompleted?null:'$0.00',growth:null,tier:null,experience:null,level:null}};
  }};
}
