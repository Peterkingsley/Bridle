import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { previewHome, type PreviewTheme, type AccountProfile } from '@bridle/domain';
import { spacing, useTheme } from './theme';
import { Badge, Button, IconButton, Label, Row, Surface } from './ui/core';
import { Icon, type IconName } from './ui/Icon';
import { CoinMark } from './ui/CoinMark';
import { Overlay } from './ui/overlay';
import { CalculatorPreview } from './CalculatorPreview';

export const destinations = {
  profile: 'Profile',
  banks: 'Bank Accounts',
  transactions: 'Transactions',
  rewards: 'Rewards',
  buy: 'Buy Crypto',
  sell: 'Sell Crypto',
} as const;
export type Destination = keyof typeof destinations;

const menuItems = [
  ['profile', 'profile'], ['banks', 'bank'], ['transactions', 'transactions'], ['rewards', 'rewards'],
] as const satisfies ReadonlyArray<readonly [Destination, IconName]>;

type HomeSummary = Record<'initials'|'tier'|'experience'|'volume'|'growth'|'level',string> & { rates:typeof previewHome.rates };

export function Home({ mode, onTheme, navigate, account, onIdentity }: {
  mode: PreviewTheme; onTheme: () => void; navigate: (route: Destination) => void;
  account?: AccountProfile; onIdentity?:()=>void;
}) {
  const theme = useTheme();
  const [menu, setMenu] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const stackActions = width < 345 || fontScale > 1.35;
  const summary: HomeSummary = account ? {
    ...previewHome, initials:account.fullName.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase(),
    experience:'0 / 1,000 XP',volume:'$0.00',growth:'+0.0%',level:'Level 1',
  } : previewHome;
  return (
    <>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingHorizontal: width < 360 ? 16 : 24 }]}>
        <View style={styles.header}>
          <IconButton label="Open menu" icon="menu" onPress={() => setMenu(true)} />
          <Label size="title" weight="bold" style={styles.greeting}>Hi Bridle</Label>
          <View style={[styles.circle, { backgroundColor: theme.menu }]} accessible={false}><Icon name="bell" color={theme.ink} size={19} /></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => navigate('profile')} style={[styles.circle, { backgroundColor: theme.avatar }]}>
            <Label tone="onAccent" weight="bold" size="small">{summary.initials}</Label>
          </Pressable>
        </View>
        <VolumeCard onBank={() => navigate('banks')} roomy={stackActions} summary={summary} />
        {account && account.kycStatus !== 'verified' && <Surface>
          <Label weight="bold">Verify your identity</Label>
          <Label tone="muted">Complete verification to start trading.</Label>
          <Button label="Verify now" onPress={onIdentity} />
        </Surface>}
        <View style={[styles.actions, stackActions && styles.stackActions]}>
          <Shortcut destination="buy" onPress={() => navigate('buy')} />
          <Shortcut destination="sell" onPress={() => navigate('sell')} />
        </View>
        <CalculatorPreview />
      </ScrollView>
      <Overlay visible={menu} title="Bridle" placement="menu" onClose={() => setMenu(false)}>
        {menuItems.map(([key, icon]) => (
          <Row key={key} label={destinations[key]} icon={icon} onPress={() => { setMenu(false); navigate(key); }} />
        ))}
        <Row label={mode === 'dark' ? 'Light Mode' : 'Dark Mode'} icon={mode === 'dark' ? 'sun' : 'moon'} onPress={() => { setMenu(false); onTheme(); }} />
      </Overlay>
    </>
  );
}

function VolumeCard({ onBank, roomy, summary }: { onBank: () => void; roomy: boolean; summary:HomeSummary }) {
  const theme = useTheme();
  return (
    <View>
      <LinearGradient colors={[theme.accent, theme.accentEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.25 }} style={styles.tier}>
        <Label tone="onAccent" weight="bold" size="small" style={styles.shrink}>{summary.tier}</Label>
        <Label tone="onAccent" weight="bold" size="caption">{summary.experience}</Label>
      </LinearGradient>
      <View style={styles.volumeWrap}>
        {roomy ? (
          <LinearGradient colors={[theme.volume, theme.volumeGlow]} style={[StyleSheet.absoluteFill, styles.roomyVolume]} />
        ) : (
          <Svg width="100%" height="100%" viewBox="0 0 347 198" preserveAspectRatio="none" style={StyleSheet.absoluteFill} accessible={false}>
            <Defs>
              <RadialGradient id="volume-glow" cx="80%" cy="30%" rx="70%" ry="90%">
                <Stop offset="0%" stopColor={theme.volumeGlow} />
                <Stop offset="72%" stopColor={theme.volume} />
              </RadialGradient>
            </Defs>
            <Path fill="url(#volume-glow)" d="M24 0H323Q347 0 347 24V126Q347 148 327 148H251Q225 148 225 173V177Q225 198 204 198H24Q0 198 0 174V24Q0 0 24 0Z" />
          </Svg>
        )}
        <View style={styles.volume}>
          <Label tone="muted" size="small" weight="bold">Total Volume</Label>
          <View style={styles.amountRow}>
            <Label size="amount" weight="bold" style={styles.shrink}>{summary.volume}</Label>
            <View style={[styles.growth, { backgroundColor: theme.growth }]}>
              <Label tone="tintInk" size="caption" weight="bold">↗ {summary.growth}</Label>
              <Label tone="muted" size="caption">this week</Label>
            </View>
          </View>
          <View style={styles.rateHeading}>
            <Label size="caption" weight="bold">Live Rates</Label>
            <Badge label="Sample" />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rateRail}>
            {previewHome.rates.map(item => (
              <View key={item.symbol} style={[styles.rateItem, { backgroundColor: theme.quiet }]}>
                <CoinMark coin={item.symbol} size={19} />
                <View>
                  <Label size="caption" weight="bold" tone="muted">{item.symbol}</Label>
                  <Label size="caption" weight="bold">{item.price}</Label>
                </View>
                <Label size="caption" tone="tintInk" weight="bold">{item.change}</Label>
              </View>
            ))}
          </ScrollView>
        </View>
        <View style={styles.cardFooter}>
          <View style={styles.level}><Label size="small" weight="bold">{summary.level}</Label></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Bank Accounts" onPress={onBank}
            style={({ pressed }) => [styles.bank, { backgroundColor: theme.menu, borderColor: theme.line, opacity: pressed ? 0.75 : 1 }]}>
            <View style={[styles.bankIcon, { backgroundColor: theme.accent }]}><Icon name="bank" color={theme.onAccent} size={14} /></View>
            <Label size="caption" weight="bold" style={styles.shrink}>Bank Accounts</Label>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Shortcut({ destination, onPress }: { destination: 'buy' | 'sell'; onPress: () => void }) {
  const theme = useTheme();
  const buy = destination === 'buy';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={destinations[destination]} onPress={onPress}
      style={({ pressed }) => [styles.shortcut, { backgroundColor: theme.panel, borderColor: theme.line, opacity: pressed ? 0.8 : 1 }]}>
      <View style={[styles.shortcutIcon, { backgroundColor: buy ? theme.accent : theme.control }]}>
        <Icon name={destination} color={buy ? theme.onAccent : theme.ink} />
      </View>
      <Label size="small" weight="bold" style={styles.shrink}>{destinations[destination]}</Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { width: '100%', maxWidth: 500, alignSelf: 'center', paddingTop: 16, paddingBottom: 24, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  greeting: { flex: 1 },
  circle: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  tier: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 24, borderTopLeftRadius: 23, borderTopRightRadius: 23, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  volumeWrap: { marginTop: -10 },
  roomyVolume: { borderRadius: 23 },
  volume: { padding: 14, gap: 7, overflow: 'hidden' },
  amountRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  growth: { borderRadius: 10, padding: 8, alignItems: 'flex-end', gap: 2 },
  rateHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rateRail: { gap: 7 },
  rateItem: { flexDirection: 'row', alignItems: 'center', borderRadius: 9, gap: 5, padding: 6 },
  cardFooter: { flexDirection: 'row', alignItems: 'stretch', gap: 5, marginTop: -1 },
  level: { flex: 1, justifyContent: 'center', padding: 14, minHeight: 48 },
  bank: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '36%', borderWidth: 1, borderRadius: 23, padding: 8, alignSelf: 'flex-end', minHeight: 44 },
  bankIcon: { width: 25, height: 25, borderRadius: 13, backgroundColor: '#D4FF1E', alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10 },
  stackActions: { flexDirection: 'column' },
  shortcut: { flex: 1, minHeight: 79, borderWidth: 1, borderRadius: 19, paddingHorizontal: 10, paddingVertical: 12, flexDirection: 'row', gap: 7, alignItems: 'center' },
  shortcutIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
});
