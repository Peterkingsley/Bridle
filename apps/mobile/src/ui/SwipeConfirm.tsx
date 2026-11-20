import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, PanResponder, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme';
import { Button, Label } from './core';
import { Icon } from './Icon';

const thumbWidth = 44;

export function SwipeConfirm({ label, onConfirm, disabled, accessibleLabel='Confirm without swiping' }: { label: string; onConfirm: () => void; disabled?: boolean; accessibleLabel?:string }) {
  const theme = useTheme();
  const offset = useRef(new Animated.Value(0)).current;
  const [trackWidth, setTrackWidth] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled?.().then(value => { if (active) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduced);
    return () => { active = false; subscription?.remove(); };
  }, []);

  const limit = Math.max(trackWidth - thumbWidth - 12, 0);
  const reset = () => {
    if (reduced) offset.setValue(0);
    else Animated.spring(offset, { toValue: 0, damping: 20, stiffness: 190, mass: 0.6, useNativeDriver: true }).start();
  };
  const gesture = PanResponder.create({
    onMoveShouldSetPanResponder: (_event, state) => !disabled && limit > 0 && state.dx > 5 && state.dx > Math.abs(state.dy),
    onPanResponderGrant: () => offset.stopAnimation(),
    onPanResponderMove: (_event, state) => offset.setValue(Math.max(0, Math.min(state.dx, limit))),
    onPanResponderRelease: (_event, state) => {
      reset();
      if (!disabled && state.dx >= limit * 0.82) onConfirm();
    },
    onPanResponderTerminate: reset,
  });

  return (
    <View style={styles.group}>
      <LinearGradient colors={disabled ? [theme.quiet, theme.quiet] : ['#D4FF24', '#B9E422']}
        start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.track}
        onLayout={event => setTrackWidth(event.nativeEvent.layout.width)} {...gesture.panHandlers}
      >
        <Animated.View style={[styles.thumb, { transform: [{ translateX: offset }] }]}>
          <Icon name="arrow" size={20} color="#F1FFD3" />
        </Animated.View>
        <Label size="small" weight="bold" tone={disabled ? 'muted' : 'onAccent'} style={styles.text}>{label}</Label>
      </LinearGradient>
      <Button label={accessibleLabel} secondary disabled={disabled} onPress={onConfirm} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  track: { borderRadius: 28, minHeight: 56, flexDirection: 'row', alignItems: 'center', padding: 6 },
  thumb: { height: thumbWidth, width: thumbWidth, borderRadius: 22, backgroundColor: '#202719', alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  text: { flex: 1, textAlign: 'center', paddingHorizontal: 8 },
});
