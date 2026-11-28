import type { Pool } from 'pg';
export type NotificationCategory='transaction'|'product'|'marketing'|'security';
export function createNotificationDispatcher(pool:Pool,environment:'mock'|'sandbox'){
  return {async dispatch(input:{userId:string;category:NotificationCategory;eventKey:string;title:string;body:string;deepLink?:string}){
    if(!/^[A-Za-z0-9._:-]{1,160}$/.test(input.eventKey)||!input.title.trim()||!input.body.trim()||input.title.length>120||input.body.length>500||input.deepLink&&!/^\/[A-Za-z0-9/_-]*$/.test(input.deepLink))throw RangeError('Invalid notification');
    const prefs=(await pool.query<{transaction_notifications:boolean;product_notifications:boolean;marketing_notifications:boolean}>('SELECT transaction_notifications,product_notifications,marketing_notifications FROM bridle.profile_preferences WHERE environment=$1 AND user_id=$2',[environment,input.userId])).rows[0];
    const optedIn=input.category==='security'||input.category==='transaction'?(prefs?.transaction_notifications??true):input.category==='product'?(prefs?.product_notifications??false):(prefs?.marketing_notifications??true);
    const row=(await pool.query<{id:string;state:string}>('INSERT INTO bridle.notification_events(environment,user_id,category,event_key,title,body,deep_link,state) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(environment,user_id,event_key) DO UPDATE SET id=bridle.notification_events.id RETURNING id,state',[environment,input.userId,input.category,input.eventKey,input.title.trim(),input.body.trim(),input.deepLink??null,optedIn?'mock_delivered':'suppressed'])).rows[0]!;
    return {id:row.id,state:row.state,channel:'in_app_mock' as const};
  }};
}
export type NotificationDispatcher=ReturnType<typeof createNotificationDispatcher>;
