/**
 * Module 15 is deliberately fixture-only until Bridle's reward owner approves
 * the production rules. These values are visual prototypes, not entitlement
 * terms, balances, or instructions to award XP.
 */
export type RewardMissionState = 'done' | 'pending' | 'available';

export interface RewardMissionFixture {
  readonly id: string;
  readonly title: string;
  readonly xp: number;
  readonly state: RewardMissionState;
  readonly action: 'none' | 'verify_identity' | 'add_bank_account';
}

export interface RewardAchievementFixture {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly state: 'unlocked' | 'locked';
}

