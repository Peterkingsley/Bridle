export type AppearancePreference = 'system' | 'light' | 'dark';

export interface ProfilePreferences {
  displayName: string;
  notifications: { transactions: boolean; product: boolean; marketing: boolean };
  appearance: AppearancePreference;
}
