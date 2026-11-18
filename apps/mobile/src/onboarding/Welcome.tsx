import { useContext, useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeContext, useTheme } from '../theme';
import { IconButton, Label } from '../ui/core';
import { WelcomeArt } from './WelcomeArt';

export const welcomeSlides = [
  { title: 'Buy and sell crypto', copy: 'Swap between crypto and cash in one place.' },
  { title: 'See live rates', copy: 'Check the latest rates before you buy or sell.' },
  { title: 'Track every trade', copy: 'Find your buys and sells in Transaction History.' },
] as const;


export function Welcome({ slide, busy, error, next, skip, login, back, onTheme }: {
  slide: number; busy: boolean; error: string;
  next: () => void; skip: () => void; login: () => void; back: () => void; onTheme: () => void;
}) {
  const mode = useContext(ThemeContext);
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const heading = useRef<View>(null);
  const content = welcomeSlides[slide] ?? welcomeSlides[0];
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(content.title);
    if (Platform.OS !== 'web') {
      const handle = findNodeHandle(heading.current);
      if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
    }
  }, [content.title]);
  return (
    <ScrollView contentContainerStyle={[styles.page, { minHeight: Math.max(700, height - 48) }]}>
      <View style={styles.header}>
        {slide > 0 ? <IconButton icon="back" label="Previous slide" onPress={back} /> : <View style={styles.spacer} />}
        <View style={styles.tools}>
          <IconButton label={mode === 'dark' ? 'Light Mode' : 'Dark Mode'} icon={mode === 'dark' ? 'sun' : 'moon'} onPress={onTheme} />
          <Pressable accessibilityRole="button" accessibilityLabel="Skip" disabled={busy} onPress={skip} style={styles.link}>
            <Label tone="tintInk" weight="bold">Skip</Label>
          </Pressable>
        </View>
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={
        slide === 0 ? 'Bridle buy and sell quotes with official USDT, BTC, ETH, BNB, SOL and XRP logos.'
          : slide === 1 ? 'Bridle live cryptocurrency rates.' : 'A successful purchase and transaction history.'
      } style={styles.art}>
        <WelcomeArt slide={slide} />
      </View>
      <View style={styles.copy}>
        <Label size="caption" weight="bold" tone="tintInk" style={styles.eyebrow}>GET STARTED  /  0{slide + 1}</Label>
        <View ref={heading} accessible accessibilityRole="header" accessibilityLabel={content.title}>
          <Label weight="bold" style={styles.title}>{content.title}</Label>
        </View>
        <Label tone="muted" style={styles.description}>{content.copy}</Label>
      </View>
      <View style={styles.footer}>
        <View accessible accessibilityLabel={'Slide ' + (slide + 1) + ' of 3'} style={styles.dots}>
          {welcomeSlides.map((item, i) => <View key={item.title} style={{
            width: i === slide ? 25 : 8, height: 8, borderRadius: 4,
            backgroundColor: i === slide ? theme.accent : theme.line,
          }} />)}
        </View>
        {!!error && <Label tone="error" accessibilityRole="alert">{error}</Label>}
        <Pressable accessibilityRole="button" accessibilityLabel={slide === 2 ? 'Create account' : 'Next'}
          accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={next}>
          <LinearGradient colors={[theme.accent, '#C7EE38']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.primary}>
            <Label tone="onAccent" weight="bold">{busy ? 'Please wait…' : slide === 2 ? 'Create account' : 'Next'}</Label>
          </LinearGradient>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Log in" disabled={busy} onPress={login} style={styles.login}>
          <Label tone="muted">Already have an account? <Label tone="tintInk" weight="bold">Log in</Label></Label>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 400, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  spacer: { width: 44 },
  link: { padding: 12, minHeight: 44, justifyContent: 'center' },
  art: { width: '100%', aspectRatio: 352 / 312, marginTop: 16 },
  copy: { marginTop: 23, gap: 12 },
  eyebrow: { letterSpacing: 1 },
  title: { fontSize: 35, lineHeight: 41 },
  description: { lineHeight: 22 },
  footer: { flex: 1, justifyContent: 'flex-end', paddingTop: 40, gap: 12 },
  dots: { flexDirection: 'row', gap: 7, marginBottom: 34 },
  primary: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 15, padding: 12 },
  login: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
