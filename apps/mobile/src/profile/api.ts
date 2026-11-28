import type { ProfilePreferences } from '@bridle/domain';
import { accountRequest } from '../auth/api';
export const loadProfilePreferences=()=>accountRequest<ProfilePreferences>('/v1/profile/preferences');
export const saveProfilePreferences=(input:Partial<ProfilePreferences>)=>accountRequest<ProfilePreferences>('/v1/profile/preferences',input);
