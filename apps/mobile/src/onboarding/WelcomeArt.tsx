import { useContext, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { coinSymbols, sampleRates, type Coin } from '@bridle/domain';
import { ThemeContext, useTheme } from '../theme';
import { CoinMark } from '../ui/CoinMark';
import { Icon } from '../ui/Icon';
import { Label } from '../ui/core';

const badgeColors: Record<Coin, string> = {
  USDT: '#DFF5EF', BTC: '#F7931A', ETH: '#EDEBFC', BNB: '#101515', SOL: '#101515', XRP: '#242835',
};

function CoinBadge({ coin, size }: { coin: Coin; size: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: badgeColors[coin], alignItems: 'center', justifyContent: 'center' }}>
    <CoinMark coin={coin} size={coin === 'BTC' ? size : size * 0.8} />
  </View>;
}

// The approved artwork is a fixed 352 x 312 composition of Bridle product UI.
export function WelcomeArt({ slide }: { slide: number }) {
  const [width, setWidth] = useState(352);
  const mode = useContext(ThemeContext);
  const theme = useTheme();
  const c = mode === 'dark'
    ? { top: '#2A2E29', bottom: '#151715', line: '#3B4036', cell: '#171916', muted: '#B3B9AD' }
    : { top: '#FFFFFF', bottom: '#F6F8F2', line: '#D7DED0', cell: '#F0F3EB', muted: '#535D50' };
  const panel = { borderColor: c.line };
  const colors = [c.top, c.bottom] as const;
  return <View style={styles.bounds} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <View style={[styles.canvas, { transform: [{ scale: width / 352 }], transformOrigin: 'top left' }]}>
      <Svg width={344} height={304} style={styles.glow}>
        <Defs><RadialGradient id="welcomeGlow"><Stop offset="0" stopColor={mode === 'dark' ? '#53643A' : '#BCD389'} stopOpacity={0.38} />
          <Stop offset="0.62" stopColor={mode === 'dark' ? '#53643A' : '#BCD389'} stopOpacity={0.17} />
          <Stop offset="1" stopColor={mode === 'dark' ? '#53643A' : '#BCD389'} stopOpacity={0} /></RadialGradient></Defs>
        <Ellipse cx={172} cy={152} rx={172} ry={152} fill="url(#welcomeGlow)" />
      </Svg>
      {slide === 0 ? <>
        <LinearGradient colors={colors} style={[styles.card, styles.sell, panel]}>
          <Label weight="bold">Sell Crypto</Label>
          <View style={styles.sellAmount}><Label weight="bold" style={{ fontSize: 24 }}>50 USDT</Label><CoinBadge coin="USDT" size={27} /></View>
        </LinearGradient>
        <LinearGradient colors={colors} style={[styles.card, styles.buy, panel]}>
          <View style={styles.headingRow}><Label size="title" weight="bold">Buy Crypto</Label>
            <View style={[styles.network, { backgroundColor: c.cell, borderColor: c.line }]}><Label size="caption" weight="bold" tone="tintInk">TRC20</Label></View></View>
          <View style={styles.fields}>
            <View style={[styles.field, { width: 136, backgroundColor: c.cell, borderColor: c.line }]}>
              <Label size="caption" style={{ color: c.muted }}>Enter amount</Label>
              <Label weight="bold" size="title">₦50,000</Label>
            </View>
            <View style={[styles.field, { width: 150, backgroundColor: c.cell, borderColor: c.line }]}>
              <View style={styles.headingRow}><Label size="caption" style={{ color: c.muted }}>You will receive</Label>
                <Label weight="bold" style={{ fontSize: 10, color: c.muted }}>USDT</Label></View>
              <Label weight="bold" style={{ fontSize: 20 }}>47.560976</Label>
            </View>
          </View>
        </LinearGradient>
        <LinearGradient colors={colors} style={[styles.card, styles.coins, panel]}>
          {coinSymbols.map(coin => <View key={coin} style={styles.coin}><CoinBadge coin={coin} size={28} />
            <Label weight="bold" style={{ fontSize: 10 }}>{coin}</Label></View>)}
        </LinearGradient>
      </> : slide === 1 ? <>
        <LinearGradient colors={colors} style={[styles.card, styles.rateBack, panel]}>
          <View style={styles.headingRow}>{sampleRates.slice(0, 2).map(rate => <View key={rate.symbol} style={styles.miniRate}>
            <CoinBadge coin={rate.symbol} size={18} /><View><Label size="caption" weight="bold">{rate.symbol}</Label>
              <Label size="caption" weight="bold">{rate.price}</Label></View></View>)}</View>
        </LinearGradient>
        <LinearGradient colors={colors} style={[styles.card, styles.rates, panel]}>
          <Label size="title" weight="bold">Live Rates</Label>
          {sampleRates.slice(0, 4).map((rate, i) => <View key={rate.symbol} style={[styles.rate, { borderTopWidth: i ? 1 : 0, borderTopColor: c.line }]}>
            <CoinBadge coin={rate.symbol} size={29} />
            <Label weight="bold" size="small" style={{ flex: 1 }}>{rate.symbol}</Label>
            <Label weight="bold" size="small">{rate.price}</Label>
            <Label weight="bold" tone="tintInk" style={{ fontSize: 12, width: 65, textAlign: 'right' }}>{rate.change}</Label>
          </View>)}
        </LinearGradient>
      </> : <>
        <LinearGradient colors={colors} style={[styles.card, styles.receipt, panel]}>
          <View style={styles.tick}><Icon name="tick" size={24} color={theme.ink} /></View>
          <View style={{ gap: 8, flex: 1 }}>
            <Label weight="bold" style={{ fontSize: 15 }}>Transaction Successful!</Label>
            <Label weight="bold" style={{ fontSize: 22 }}>₦100,000</Label>
            <Label size="caption" tone="muted">You bought 95.121951 USDT</Label>
          </View>
        </LinearGradient>
        <LinearGradient colors={colors} style={[styles.card, styles.history, panel]}>
          <View style={styles.headingRow}><Label weight="bold" style={{ fontSize: 13 }}>Transaction History</Label><Label tone="muted" style={{ fontSize: 9 }}>View all ›</Label></View>
          {[
            { coin: 'USDT', title: 'Sold USDT', detail: 'TRC20 · Nov 9 · 12:24 PM', amount: '+₦425,000' },
            { coin: 'BTC', title: 'Bought BTC', detail: 'Bitcoin · Nov 9 · 10:12 AM', amount: '−₦300,000' },
            { coin: 'USDT', title: 'Sold USDT', detail: 'BEP20 · Nov 9 · 08:43 PM', amount: '+₦210,000' },
          ].map((row, i) => <View key={row.detail} style={[styles.historyRow, { borderTopColor: c.line, borderTopWidth: i ? 1 : 0 }]}>
            <CoinBadge coin={row.coin as 'USDT' | 'BTC'} size={27} />
            <View style={{ flex: 1, gap: 4 }}><Label weight="bold" style={{ fontSize: 11 }}>{row.title}</Label>
              <Label tone="muted" style={{ fontSize: 8 }}>{row.detail}</Label></View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}><Label weight="bold" style={{ fontSize: 11 }} tone={i === 1 ? 'ink' : 'tintInk'}>{row.amount}</Label>
              <Label tone="muted" style={{ fontSize: 8 }}>Completed</Label></View>
          </View>)}
        </LinearGradient>
      </>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  bounds: { width: '100%', height: '100%', overflow: 'hidden' },
  canvas: { position: 'absolute', width: 352, height: 312 },
  glow: { position: 'absolute', left: 4, top: 4 },
  card: { position: 'absolute', borderWidth: 1, borderRadius: 19, padding: 12 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sell: { left: 137, top: 15, width: 198, height: 96, transform: [{ rotate: '7deg' }], opacity: 0.88 },
  sellAmount: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  buy: { left: 17, top: 91, width: 318, height: 132, gap: 13 },
  network: { width: 64, minHeight: 23, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  fields: { flexDirection: 'row', gap: 8 },
  field: { height: 70, borderWidth: 1, borderRadius: 12, padding: 10, justifyContent: 'space-between' },
  coins: { left: 18, top: 234, width: 316, height: 63, flexDirection: 'row', padding: 7, justifyContent: 'space-around', borderRadius: 15 },
  coin: { width: 42, alignItems: 'center', gap: 6 },
  rateBack: { left: 61, top: 19, width: 271, height: 85, opacity: 0.82, transform: [{ rotate: '7deg' }] },
  miniRate: { flexDirection: 'row', alignItems: 'center', gap: 5, width: 120 },
  rates: { left: 16, top: 68, width: 320, height: 224, padding: 15 },
  rate: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  receipt: { left: 71, top: 19, width: 254, height: 105, flexDirection: 'row', gap: 10, transform: [{ rotate: '6deg' }], opacity: 0.88 },
  tick: { width: 39, height: 39, backgroundColor: '#547014', borderWidth: 5, borderColor: '#95B31D', borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  history: { left: 17, top: 111, width: 318, height: 190, gap: 6 },
  historyRow: { height: 47, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
