import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rewardFixture, rewardPolicy } from '../../../packages/domain/src/index.ts';

test('rewards screen uses explicitly non-production fixture rules', () => {
  assert.equal(rewardFixture.dataMode, 'fixture');
  assert.equal(rewardFixture.rulesVersion, rewardPolicy.version);
  assert.equal(rewardFixture.experience < rewardFixture.nextTierExperience, true);
  assert.equal(rewardFixture.missions.some(mission => mission.action === 'verify_identity'), true);
  assert.equal(rewardFixture.missions.some(mission => mission.action === 'add_bank_account'), true);
  assert.equal(rewardFixture.achievements.some(achievement => achievement.state === 'locked'), true);
  assert.equal(rewardPolicy.resetTimezone, 'UTC');
  assert.equal(rewardPolicy.monetaryValue, false);
});
