import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Button, Label } from '../ui/core';
import { useTheme } from '../theme';
import { CoinMark } from '../ui/CoinMark';
import { Icon } from '../ui/Icon';

const scenes = [
  'Bridle. Control your money.',
  'Slow transfers. Hidden fees. Confusing apps.',
  'Crypto to fiat in around two minutes. A sample crypto sale.',
  'Live rates. Zero surprises.',
  'Trade. Earn. Level up.',
  'A sample successful transaction.',
  'Bridle. Crypto to cash. Your rules.',
];

export function Launch({ open }: { open: () => void }) {
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [replay, setReplay] = useState(false);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') setPlaying(false);
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timeout = setTimeout(() => {
      if (scene < scenes.length - 1) setScene(scene + 1);
      else { setPlaying(false); setReplay(true); }
    }, 3500);
    return () => clearTimeout(timeout);
  }, [playing, scene]);
  const toggle = () => {
    if (replay) { setScene(0); setReplay(false); }
    setPlaying(!playing);
  };
  const selected = scenes[scene] ?? scenes[0]!;
  useEffect(() => {
    if (playing) AccessibilityInfo.announceForAccessibility(selected);
  }, [playing, selected]);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.center}>
        <LaunchScene scene={scene} />
        <View style={styles.actions}>
          <View style={styles.action}><Button label={replay ? 'Replay' : playing ? 'Pause' : 'Play'} secondary onPress={toggle} /></View>
          <View style={styles.action}><Button label="Open App" onPress={open} /></View>
        </View>
      </View>
    </ScrollView>
  );
}

function LaunchScene({ scene }: { scene: number }) {
  const theme = useTheme();
  return <View style={[styles.scene, { backgroundColor: theme.control, borderColor: theme.line }]}>
    <LinearGradient colors={[theme.soft, 'transparent']} style={StyleSheet.absoluteFill} />
    {scene === 0 ? <View style={styles.feature}>
      <Label weight="bold" style={styles.brand}>🐴 Bridle</Label>
      <Label tone="tintInk" style={styles.slogan}>CONTROL YOUR MONEY</Label>
    </View> : scene === 1 ? <View style={styles.feature}>
      <Label weight="bold" style={styles.title}>Slow transfers.</Label>
      <Label weight="bold" tone="tintInk" style={styles.title}>Hidden fees.</Label>
      <Label weight="bold" style={styles.title}>Confusing apps.</Label>
    </View> : scene === 2 ? <View style={styles.feature}>
      <Label>Crypto ⇄ Fiat in</Label><Label weight="bold" tone="tintInk" style={styles.brand}>~2 min</Label>
      <Label size="small" tone="muted">USDT · BTC · ETH → ₦ ₵ KSh R</Label>
      <View style={[styles.quote, { backgroundColor: theme.panel }]}>
        <View style={styles.row}><CoinMark coin="USDT" size={26} /><Label weight="bold">Sell Crypto</Label><Label weight="bold">100 USDT</Label></View>
        <View style={styles.row}><Label tone="muted">You get</Label><Label weight="bold">₦102,500</Label></View>
        <Label weight="bold" tone="tintInk" style={{ textAlign: 'center' }}>Continue →</Label>
      </View>
    </View> : scene === 3 ? <View style={styles.feature}>
      <Label weight="bold" style={styles.title}>Live rates.</Label><Label weight="bold" tone="tintInk" style={styles.title}>Zero surprises.</Label>
      <View style={[styles.row, { flexWrap: 'wrap', justifyContent: 'center' }]}>{[
        { symbol: 'BTC', price: '$66,477', change: '+2.30%' },
        { symbol: 'ETH', price: '$3,182', change: '+1.80%' },
        { symbol: 'USDT', price: '₦996', change: '+1.30%' },
      ].map(rate => <View key={rate.symbol} style={[styles.rate, { backgroundColor: theme.panel }]}>
        <CoinMark coin={rate.symbol as 'BTC' | 'ETH' | 'USDT'} size={28} /><Label weight="bold">{rate.symbol}</Label><Label>{rate.price}</Label>
        <Label size="small" tone="tintInk">{rate.change}</Label>
      </View>)}</View>
    </View> : scene === 4 ? <View style={styles.feature}>
      <Label weight="bold" style={styles.title}>Trade.</Label><Label weight="bold" tone="tintInk" style={styles.title}>Level up.</Label>
      <Label weight="bold" style={styles.title}>Earn.</Label>
      <View style={styles.row}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(day => <Label key={day} size="small" tone="muted">{day}</Label>)}</View>
      <View style={[styles.quote, { backgroundColor: theme.panel }]}><Label weight="bold">Bronze Trader</Label><Label tone="tintInk">1000 / 1,000 XP</Label></View>
    </View> : scene === 5 ? <View style={styles.feature}>
      <View style={[styles.tick, { backgroundColor: theme.soft, borderColor: theme.accent }]}><Icon name="tick" color={theme.accent} size={36} /></View>
      <Label weight="bold" style={styles.title}>Transaction Successful!</Label><Label tone="muted">₦102,500 sent to your bank</Label>
    </View> : <View style={styles.feature}>
      <Label weight="bold" style={styles.brand}>🐴 Bridle</Label><Label weight="bold" style={styles.title}>Crypto ⇄ Cash.</Label>
      <Label weight="bold" tone="tintInk" style={styles.title}>Your rules.</Label><Label tone="muted">Now live · Download today</Label>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  center: { width: '100%', maxWidth: 650, alignSelf: 'center', gap: 24 },
  scene: { minHeight: 340, borderWidth: 1, borderRadius: 24, padding: 24, overflow: 'hidden', justifyContent: 'center' },
  feature: { alignItems: 'center', gap: 14 },
  brand: { fontSize: 46, textAlign: 'center' },
  title: { fontSize: 28, textAlign: 'center' },
  slogan: { fontSize: 11, letterSpacing: 3, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  quote: { padding: 16, borderRadius: 16, gap: 16, width: '100%' },
  rate: { borderRadius: 14, padding: 12, alignItems: 'center', gap: 10 },
  tick: { width: 80, height: 80, borderRadius: 44, borderWidth: 6, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  action: { flex: 1, maxWidth: 180 },
});
