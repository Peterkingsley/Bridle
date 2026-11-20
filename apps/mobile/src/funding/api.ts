import type {FundingSummary} from '@bridle/domain';
import {accountRequest} from '../auth/api';
import {checkedFunding} from './model';
const path=(id:string)=>'/v1/buy/orders/'+encodeURIComponent(id);
export const fundingStatus=async(id:string,signal?:AbortSignal)=>checkedFunding(await accountRequest<FundingSummary>(path(id)+'/funding',undefined,signal),id);
export const fundingInstructions=async(id:string)=>checkedFunding(await accountRequest<FundingSummary>(path(id)+'/instructions',{}),id);
export const reportPayment=async(id:string)=>checkedFunding(await accountRequest<FundingSummary>(path(id)+'/report',{}),id);
