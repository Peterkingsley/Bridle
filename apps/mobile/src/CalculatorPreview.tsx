import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { coinSymbols, type Coin } from '@bridle/domain';
import { useTheme } from './theme';
import { AmountField, Badge, Label, PickerButton, Surface } from './ui/core';
import { CoinMark } from './ui/CoinMark';
import { Icon } from './ui/Icon';
import { PickerSheet } from './ui/overlay';

const fiat = {
  NGN: { country: 'Nigeria', symbol: '₦', buy: 1566, sell: 1551 },
  ZAR: { country: 'South Africa', symbol: 'R', buy: 18.6, sell: 18.32 },
  KES: { country: 'Kenya', symbol: 'KSh ', buy: 130.4, sell: 129 },
  GHS: { country: 'Ghana', symbol: 'GH₵', buy: 12.2, sell: 12.05 },
  UGX: { country: 'Uganda', symbol: 'USh ', buy: 3720, sell: 3670 },
} as const;
const coins: Record<Coin, { label: string; fixtureUsd: number; amount: string }> = {
  USDT: { label: 'Tether', fixtureUsd: 1, amount: '500' },
  BTC: { label: 'Bitcoin', fixtureUsd: 68431, amount: '0.01' },
  ETH: { label: 'Ethereum', fixtureUsd: 3276, amount: '0.15' },
  BNB: { label: 'BNB', fixtureUsd: 590, amount: '1' },
  SOL: { label: 'Solana', fixtureUsd: 152, amount: '3' },
  XRP: { label: 'XRP', fixtureUsd: 0.52, amount: '1000' },
};
type Fiat = keyof typeof fiat;
type Mode = 'Buy' | 'Sell';

const number = (value: number, digits = 2) => value.toLocaleString('en-US', { maximumFractionDigits: digits });

export function CalculatorPreview() {
  const theme = useTheme();
  const [mode, setMode] = useState<Mode>('Sell');
  const [coin, setCoin] = useState<Coin>('USDT');
  const [currency, setCurrency] = useState<Fiat>('NGN');
  const [amount, setAmount] = useState('500');
  const [picker, setPicker] = useState<'crypto' | 'fiat' | null>(null);
  const local = fiat[currency];
  const asset = coins[coin];
  const rate = asset.fixtureUsd * (mode === 'Buy' ? local.buy : local.sell);
  const isBuy = mode === 'Buy';
  // This calculation is for the UI fixture. Trading quotes will come from the API.
  const total = isBuy ? number(Number(amount) / rate, 8) : local.symbol + number(Number(amount) * rate);
  const chooseFiat = <PickerButton label={currency} onPress={() => setPicker('fiat')} />;
  const chooseCoin = <PickerButton label={coin} icon={<CoinMark coin={coin} size={18} />} onPress={() => setPicker('crypto')} />;

  return (
    <Surface>
      <View style={styles.row}><Label size="title" weight="bold">Rate calculator</Label><Badge label="Estimate" /></View>
      <View style={[styles.rates, { backgroundColor: theme.quiet }]}>
        <View style={styles.row}>
          <View style={styles.quote}>
            <Label tone="muted" size="caption" weight="bold">Buy rate</Label>
            <Label weight="bold">{local.symbol}{number(asset.fixtureUsd * local.buy)}</Label>
            <Label tone="muted" size="caption">per {coin}</Label>
          </View>
          <View style={[styles.quote, { borderLeftColor: theme.line, borderLeftWidth: 1, paddingLeft: 10 }]}>
            <Label tone="muted" size="caption" weight="bold">Sell rate</Label>
            <Label weight="bold">{local.symbol}{number(asset.fixtureUsd * local.sell)}</Label>
            <Label tone="muted" size="caption">per {coin}</Label>
          </View>
        </View>
        <Label size="caption" tone="muted">Sample rates · before fees</Label>
      </View>
      <View style={styles.row}>
        <Label size="small" weight="bold">Calculate</Label>
        <View style={styles.segment}>
          {(['Sell', 'Buy'] as const).map(next => (
            <Pressable key={next} accessibilityRole="button" accessibilityState={{ selected: next === mode }}
              onPress={() => {
                if (mode === next) return;
                setMode(next);
                setAmount(next === 'Buy' ? String(Math.round(Number(asset.amount) * asset.fixtureUsd * local.buy)) : asset.amount);
              }}
              style={[styles.tab, { backgroundColor: next === mode ? theme.accent : theme.panel, borderColor: next === mode ? theme.accent : theme.line }]}
            >
              <Label weight="bold" size="caption" tone={next === mode ? 'onAccent' : 'ink'}>{next} rate</Label>
            </Pressable>
          ))}
        </View>
      </View>
      <AmountField label="You send" value={amount} onChange={value => {
        if (/^\d{0,10}(?:\.\d{0,8})?$/.test(value)) setAmount(value);
      }} trailing={isBuy ? chooseFiat : chooseCoin} />
      <View style={[styles.direction, { backgroundColor: theme.quiet }]} accessible={false}>
        <Icon name="arrowDown" color={theme.muted} size={14} />
      </View>
      <AmountField label="You get" value={Number.isFinite(Number(amount)) ? total : '—'} result trailing={isBuy ? chooseCoin : chooseFiat} />
      <PickerSheet title="Choose cryptocurrency" visible={picker === 'crypto'} onClose={() => setPicker(null)} selected={coin}
        options={coinSymbols.map(key => ({ key, label: key, description: coins[key].label, icon: <CoinMark coin={key} /> }))}
        onSelect={key => {
          const next = key as Coin;
          setCoin(next);
          if (!isBuy) setAmount(coins[next].amount);
          setPicker(null);
        }} />
      <PickerSheet title="Choose local currency" visible={picker === 'fiat'} onClose={() => setPicker(null)} selected={currency}
        options={Object.entries(fiat).map(([key, value]) => ({ key, label: key, description: value.country }))}
        onSelect={key => { setCurrency(key as Fiat); setPicker(null); }} />
    </Surface>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  quote: { flex: 1, gap: 2 },
  rates: { padding: 10, borderRadius: 13, gap: 5 },
  segment: { flexDirection: 'row', gap: 6, flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end' },
  tab: { borderRadius: 22, borderWidth: 1, minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  direction: { alignSelf: 'center', width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
