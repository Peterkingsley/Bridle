import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { coinSymbols, type Coin, type PreviewState } from '@bridle/domain';
import { useTheme } from './theme';
import { AmountField, Badge, Button, Label, PickerButton, Row, Surface } from './ui/core';
import { CoinMark } from './ui/CoinMark';
import { PickerSheet } from './ui/overlay';
import { SwipeConfirm } from './ui/SwipeConfirm';

const states: PreviewState[] = ['active', 'loading', 'empty', 'error', 'disabled'];

export function ComponentPreview({ onTheme }: { onTheme: () => void }) {
  const theme = useTheme();
  const [state, setState] = useState<PreviewState>('active');
  const [amount, setAmount] = useState('500');
  const [coin, setCoin] = useState<Coin>('USDT');
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const ready = state === 'active';

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.preview}>
      <Label accessibilityRole="header" size="heading" weight="bold">Bridle components</Label>
      <Button label="Switch theme" onPress={onTheme} secondary />
      <View style={styles.states} accessibilityLabel="Component states">
        {states.map(next => (
          <Pressable key={next} accessibilityRole="button" accessibilityState={{ selected: state === next }}
            onPress={() => { setState(next); setFeedback(''); }}
            style={[styles.state, { backgroundColor: state === next ? theme.accent : theme.quiet }]}>
            <Label weight="bold" size="small" tone={state === next ? 'onAccent' : 'ink'}>{next}</Label>
          </Pressable>
        ))}
      </View>
      <Surface>
        <Badge label="Estimate" />
        <AmountField label="Enter amount" value={state === 'empty' ? '' : amount} onChange={setAmount} disabled={!ready}
          error={state === 'error' ? 'Enter an amount to continue.' : undefined}
          trailing={<PickerButton label={coin} onPress={() => setOpen(true)} icon={<CoinMark coin={coin} size={18} />} />} />
        <Button label="Continue" loading={state === 'loading'} disabled={state === 'disabled' || state === 'empty'}
          onPress={() => state === 'error' ? setState('active') : setFeedback('Preview continued.')} />
        {state === 'empty' ? <Label tone="muted">No saved accounts yet.</Label> :
          <Row label="Bank Accounts" icon="bank" disabled={!ready} onPress={() => setFeedback('Bank Accounts selected.')} />}
        {state === 'error' && <Button label="Retry" secondary onPress={() => setState('active')} />}
      </Surface>
      <Surface>
        <Label weight="bold">Swipe confirmation</Label>
        <SwipeConfirm label="Swipe if you have made payment" disabled={!ready} onConfirm={() => setFeedback('Preview confirmed.')} />
        {!!feedback && <Label tone="result" accessibilityLiveRegion="polite">{feedback}</Label>}
      </Surface>
      <PickerSheet title="Choose cryptocurrency" visible={open} selected={coin} onClose={() => setOpen(false)}
        options={coinSymbols.map(key => ({ key, label: key, icon: <CoinMark coin={key} /> }))}
        onSelect={key => { setCoin(key as Coin); setOpen(false); }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  preview: { padding: 20, gap: 16, width: '100%', maxWidth: 520, alignSelf: 'center' },
  states: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  state: { borderRadius: 20, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
});
