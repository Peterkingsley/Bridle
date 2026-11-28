import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { rewardFixture, type RewardAchievementFixture, type RewardMissionFixture } from '@bridle/domain';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Label, Surface } from '../ui/core';
import { Icon } from '../ui/Icon';
import { radius, spacing, useTheme } from '../theme';

type Tab = 'missions' | 'achievements';
type RewardAction = 'identity' | 'banks';

export function Rewards({ back, open }: { back: () => void; open: (action: RewardAction) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('missions');
  const fixture = rewardFixture;
  const percent = Math.round((fixture.experience / fixture.nextTierExperience) * 100);

  return <ScrollView contentContainerStyle={[styles.page, { paddingTop: Math.max(insets.top + 10, 20), paddingBottom: Math.max(insets.bottom + 24, 32) }]}>
    <View style={styles.header}>
      <IconButton label="Back to Home" icon="back" onPress={back} />
      <Label accessibilityRole="header" weight="bold" size="heading" style={styles.title}>Rewards</Label>
      <View style={[styles.headerIcon, { backgroundColor: theme.menu }]}><Icon name="trophy" color={theme.ink} size={18} /></View>
    </View>

    <LinearGradient colors={[theme.accent, theme.accentEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tier}>
      <View style={styles.tierRow}>
        <View><Label size="caption" weight="medium" tone="onAccent">Your progress</Label><Label weight="bold" size="title" tone="onAccent">{fixture.experience.toLocaleString()} / {fixture.nextTierExperience.toLocaleString()} XP</Label></View>
        <View style={styles.tierRight}><Label size="caption" tone="onAccent">Trader tier</Label><Label size="small" weight="bold" tone="onAccent">{fixture.tier}</Label><Label size="caption" tone="onAccent">{fixture.level}</Label></View>
      </View>
      <View style={styles.progressTrack}><View style={[styles.progressBar, { width: `${percent}%` }]} /></View>
    </LinearGradient>

    <View style={styles.progressGrid}>
      {fixture.progress.map((item, index) => <View key={item.label} style={[styles.progressItem, { backgroundColor: theme.panel, borderColor: theme.line }]}>
        <View style={[styles.progressIcon, { backgroundColor: item.complete ? theme.accent : theme.quiet }]}>
          <Icon name={index === 0 ? 'checkCircle' : index === 1 ? 'transactions' : index === 2 ? 'sparkle' : 'rewards'} color={item.complete ? theme.onAccent : theme.ink} size={15} />
        </View>
        <Label size="caption" weight="bold" numberOfLines={1}>{item.label}</Label>
        <Label size="caption" tone="muted" numberOfLines={1}>{item.value}</Label>
      </View>)}
    </View>

    <View style={[styles.tabs, { backgroundColor: theme.quiet }]}>
      <TabButton current={tab} value="missions" onPress={setTab} />
      <TabButton current={tab} value="achievements" onPress={setTab} />
    </View>

    <Surface style={styles.explainer}>
      <View style={[styles.explainerIcon, { backgroundColor: theme.soft }]}><Icon name="rewards" color={theme.tintInk} size={18} /></View>
      <View style={styles.flex}><Label weight="bold" size="small">Trade & Earn Rewards</Label><Label size="caption" tone="muted">Complete missions, earn XP and unlock exclusive ranges.</Label></View>
      <Pressable accessibilityRole="button" accessibilityLabel={tab === 'missions' ? 'View achievements' : 'View missions'} onPress={() => setTab(tab === 'missions' ? 'achievements' : 'missions')}
        style={({ pressed }) => [styles.view, { backgroundColor: theme.accent, opacity: pressed ? 0.78 : 1 }]}><Label size="caption" weight="bold" tone="onAccent">View</Label></Pressable>
    </Surface>

    {tab === 'missions' ? <Missions open={open} /> : <Achievements />}
    <Label size="caption" tone="muted" style={styles.fixtureNote}>Sandbox rewards only — XP has no cash, crypto or transfer value.</Label>
  </ScrollView>;
}

function TabButton({ current, value, onPress }: { current: Tab; value: Tab; onPress: (tab: Tab) => void }) {
  const theme = useTheme();
  const active = current === value;
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={value === 'missions' ? 'Missions' : 'Achievements'} onPress={() => onPress(value)}
    style={({ pressed }) => [styles.tab, { backgroundColor: active ? theme.panel : 'transparent', opacity: pressed ? 0.75 : 1 }]}>
    <Label weight="bold" size="small" tone={active ? 'ink' : 'muted'}>{value === 'missions' ? 'Missions' : 'Achievements'}</Label>
  </Pressable>;
}

function Missions({ open }: { open: (action: RewardAction) => void }) {
  return <View style={styles.section}>
    <View style={styles.sectionHeader}><Label weight="bold" size="small">Daily Missions</Label><Label size="caption" tone="muted">Fixture reset · 00:00 UTC</Label></View>
    {rewardFixture.missions.map(mission => <MissionRow key={mission.id} mission={mission} open={open} />)}
  </View>;
}

function MissionRow({ mission, open }: { mission: RewardMissionFixture; open: (action: RewardAction) => void }) {
  const theme = useTheme();
  const label = mission.state === 'done' ? 'Done' : mission.state === 'pending' ? 'Pending' : 'Go';
  const action = () => { if (mission.action === 'verify_identity') open('identity'); if (mission.action === 'add_bank_account') open('banks'); };
  return <Surface style={styles.rowSurface}>
    <View style={[styles.missionIcon, { backgroundColor: mission.state === 'done' ? theme.soft : theme.quiet }]}><Icon name={mission.state === 'done' ? 'checkCircle' : mission.action === 'add_bank_account' ? 'bank' : 'lock'} color={mission.state === 'done' ? theme.tintInk : theme.muted} size={18} /></View>
    <View style={styles.flex}><Label weight="bold" size="small">{mission.title}</Label><Label size="caption" tone="tintInk">+{mission.xp} XP</Label></View>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${mission.title}`} disabled={mission.state !== 'available'} onPress={action}
      style={({ pressed }) => [styles.missionAction, { backgroundColor: mission.state === 'available' ? theme.accent : mission.state === 'done' ? theme.soft : theme.quiet, opacity: pressed ? 0.75 : 1 }]}>
      <Label size="caption" weight="bold" tone={mission.state === 'available' ? 'onAccent' : mission.state === 'done' ? 'tintInk' : 'muted'}>{label}</Label>
    </Pressable>
  </Surface>;
}

function Achievements() {
  return <View style={styles.section}>
    <View style={styles.sectionHeader}><Label weight="bold" size="small">Achievements</Label><Label size="caption" tone="muted">Your milestones</Label></View>
    {rewardFixture.achievements.map(achievement => <AchievementRow key={achievement.id} achievement={achievement} />)}
  </View>;
}

function AchievementRow({ achievement }: { achievement: RewardAchievementFixture }) {
  const theme = useTheme();
  const unlocked = achievement.state === 'unlocked';
  return <Surface style={styles.rowSurface}>
    <View style={[styles.missionIcon, { backgroundColor: unlocked ? theme.soft : theme.quiet }]}><Icon name={unlocked ? 'trophy' : 'lock'} color={unlocked ? theme.tintInk : theme.muted} size={18} /></View>
    <View style={styles.flex}><Label weight="bold" size="small">{achievement.title}</Label><Label size="caption" tone="muted">{achievement.detail}</Label></View>
    <Label size="caption" weight="bold" tone={unlocked ? 'tintInk' : 'muted'}>{unlocked ? 'Unlocked' : 'Locked'}</Label>
  </Surface>;
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 500, alignSelf: 'center', paddingHorizontal: spacing.lg, gap: spacing.md },
  header: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, marginLeft: spacing.md },
  headerIcon: { width: 44, height: 44, borderRadius: radius.round, justifyContent: 'center', alignItems: 'center' },
  tier: { minHeight: 86, borderRadius: radius.input, padding: spacing.md, justifyContent: 'space-between' },
  tierRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  tierRight: { alignItems: 'flex-end' },
  progressTrack: { height: 6, borderRadius: radius.round, backgroundColor: '#151A08', overflow: 'hidden' },
  progressBar: { height: '100%', borderRadius: radius.round, backgroundColor: '#FFFFFF' },
  progressGrid: { flexDirection: 'row', gap: spacing.xs },
  progressItem: { flex: 1, minHeight: 83, borderWidth: 1, borderRadius: 11, padding: spacing.sm, gap: 3, justifyContent: 'center' },
  progressIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderRadius: radius.round, padding: 4, gap: 4 },
  tab: { flex: 1, minHeight: 36, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  explainer: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm },
  explainerIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  view: { minWidth: 48, minHeight: 30, borderRadius: radius.round, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.sm },
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.xs },
  rowSurface: { minHeight: 64, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  missionIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  missionAction: { minWidth: 58, minHeight: 29, paddingHorizontal: spacing.sm, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  fixtureNote: { textAlign: 'center', paddingHorizontal: spacing.md, lineHeight: 17 },
});
