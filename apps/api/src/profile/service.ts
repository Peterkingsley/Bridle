import type { Pool } from 'pg';
import type { ProfilePreferences } from '@bridle/domain';

export function createProfilePreferences(pool:Pool,environment:'mock'|'sandbox') {
  async function read(userId:string):Promise<ProfilePreferences> {
    const user=(await pool.query<{full_name:string}>('SELECT full_name FROM bridle.auth_users WHERE environment=$1 AND id=$2',[environment,userId])).rows[0];
    if(!user)throw Error('Profile owner not found');
    const row=(await pool.query<{display_name:string;transaction_notifications:boolean;product_notifications:boolean;marketing_notifications:boolean;appearance:ProfilePreferences['appearance']}>(
      'SELECT display_name,transaction_notifications,product_notifications,marketing_notifications,appearance FROM bridle.profile_preferences WHERE environment=$1 AND user_id=$2',[environment,userId])).rows[0];
    return row?{displayName:row.display_name,notifications:{transactions:row.transaction_notifications,product:row.product_notifications,marketing:row.marketing_notifications},appearance:row.appearance}:
      {displayName:user.full_name,notifications:{transactions:true,product:false,marketing:true},appearance:'system'};
  }
  return {read,async update(userId:string,input:Partial<ProfilePreferences>) {
    const current=await read(userId);
    const next:ProfilePreferences={displayName:input.displayName?.trim()||current.displayName,notifications:{...current.notifications,...input.notifications},appearance:input.appearance??current.appearance};
    if(next.displayName.length<1||next.displayName.length>60||next.displayName.includes('\0'))throw RangeError('Invalid display name');
    await pool.query(`INSERT INTO bridle.profile_preferences(environment,user_id,display_name,transaction_notifications,product_notifications,marketing_notifications,appearance)
      VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(environment,user_id) DO UPDATE SET display_name=excluded.display_name,transaction_notifications=excluded.transaction_notifications,product_notifications=excluded.product_notifications,marketing_notifications=excluded.marketing_notifications,appearance=excluded.appearance,updated_at=now()`,
      [environment,userId,next.displayName,next.notifications.transactions,next.notifications.product,next.notifications.marketing,next.appearance]);
    return next;
  }};
}
export type ProfilePreferenceService=ReturnType<typeof createProfilePreferences>;
